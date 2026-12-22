// Fixed camera registration. Coordinates use pixel edges in the uncropped source,
// not the centre of a texel. Reference sheets may be editor parts or a full PNG.
import path from 'node:path';
import { hashFile, json, ensure, clamp, round, median, mean, quantile, stats, nameSafe } from './lib/base.mjs';
import { read, cut, resized } from './lib/pixels.mjs';
import { alpha, blobs } from './lib/masks.mjs';
import { spriteMath } from './lib/upstream.mjs';

const valid=(x,max)=>Number.isFinite(x)&&x>=0&&x<=max;
const high=(img,i)=>img.rgba[i*4+3]>=120;
const gray=(a,i)=>(a[i]*.299+a[i+1]*.587+a[i+2]*.114)*a[i+3]/255;
const roundValues=p=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,typeof v==='number'?round(v,6):v]));
function reject(reason,evidence={}){
  throw Object.assign(new Error(reason),{code:'LANDMARKS_NEEDED',evidence});
}

export async function readReference({meta,index=0,top=null,png}={}){
  ensure(meta&&typeof meta==='string','A reference metadata path is required','REFERENCE');
  const file=path.resolve(meta),spec=json(file);
  const {cols,rows,frameCount=cols*rows,anchorX,anchorY}=spec;
  let {cellWidth:w,cellHeight:h}=spec;
  ensure([cols,rows].every(x=>Number.isInteger(x)&&x>=1&&x<=1024)&&
    frameCount===cols*rows&&Number.isInteger(index)&&index>=0&&index<frameCount,
    'Invalid reference grid or frame index','REFERENCE');
  ensure(valid(anchorX,1)&&valid(anchorY,1),'Reference requires both normalized anchors','REFERENCE');
  let img,files=[file];
  if(spec.parts){
    ensure(!png&&Array.isArray(spec.parts)&&[w,h].every(x=>Number.isInteger(x)&&x>0),'Invalid reference part layout','REFERENCE');
    const coverage=new Uint8Array(frameCount);
    const x=index%cols,y=Math.floor(index/cols);
    for(const p of spec.parts){
      ensure([p.rows,p.cols,p.col0,p.row0].every(Number.isInteger)&&p.rows>0&&p.cols>0&&p.col0>=0&&p.row0>=0&&
        p.col0+p.cols<=cols&&p.row0+p.rows<=rows&&/\.png$/i.test(p.file),'Part outside reference grid','REFERENCE');
      const partFile=path.join(path.dirname(file),nameSafe(p.file));
      files.push(partFile);
      for(let j=p.row0;j<p.row0+p.rows;j++)for(let i=p.col0;i<p.col0+p.cols;i++)
        ensure(++coverage[j*cols+i]===1,'Overlapping reference parts','REFERENCE');
      if(x>=p.col0&&x<p.col0+p.cols&&y>=p.row0&&y<p.row0+p.rows){
        const block=await read(partFile);
        ensure(block.width===w*p.cols&&block.height===h*p.rows,'Reference part has wrong dimensions','REFERENCE');
        img=cut(block,(x-p.col0)*w,(y-p.row0)*h,w,h);
      }
    }
    ensure(coverage.every(x=>x===1),'Incomplete reference sheet','REFERENCE');
  }else{
    const source=png?path.resolve(png):file.replace(/(?:\.meta)?\.json$/i,'.png');
    ensure(/\.png$/i.test(source),'Reference needs a PNG','REFERENCE');
    files.push(source);
    const sheet=await read(source);
    w??=sheet.width/cols;h??=sheet.height/rows;
    ensure(Number.isInteger(w)&&Number.isInteger(h)&&w*cols===sheet.width&&h*rows===sheet.height,'Uneven reference cells','REFERENCE');
    img=cut(sheet,index%cols*w,Math.floor(index/cols)*h,w,h);
  }
  return referenceProfile(img,{anchorX,anchorY,top:top??spec.semanticTop??null,index,inputs:files.map(p=>({name:path.basename(p),sha256:hashFile(p)}))});
}

// A reliable crown starts with a horizontal run in a substantial connected
// component. Ignore single sparks, corner marks and distant low-alpha haze.
function crown(img,sole,xHint=null,projectedTop=null){
  const {width:w,height:h,rgba:a}=img,mask=alpha(img);
  for(let i=0;i<mask.length;i++)if(a[i*4]>a[i*4+1]+60 && a[i*4+2]<a[i*4]*.58)mask[i]=0;
  const {labels,items}=blobs(mask,w,h,120),head=items.filter(o=>o.area>h*h*.008&&o.y<sole-h*.33);
  if(!head.length)return null;
  const allowed=new Set(head.map(o=>o.id)),minRun=Math.max(3,Math.round(h*.011));
  const l=xHint==null?0:Math.max(0,Math.floor(xHint-.32*h));
  const r=xHint==null?w:Math.min(w,Math.ceil(xHint+.23*h));
  const start=projectedTop==null?0:Math.max(0,Math.floor(projectedTop-h*.05));
  const end=projectedTop==null?sole-h*.33:Math.min(h,projectedTop+h*.05);
  for(let y=start;y<end;y++){
    let run=0;
    for(let x=l;x<r;x++){
      run=allowed.has(labels[y*w+x])?run+1:0;
      if(run>=minRun)return y;
    }
  }
  return null;
}
export function referenceProfile(image,{anchorX,anchorY,top=null,index=0,inputs=[]}){
  const {width,height}=image,axis=width*anchorX,sole=height*(1-anchorY);
  top??=crown(image,sole,axis);
  ensure(valid(axis,width)&&valid(sole,height)&&valid(top,sole-60),'Reference must show a standing head, face and feet (>=60px)','REFERENCE');
  const heightPx=sole-top;
  const pigment=lip(image,axis,top+heightPx*.324,heightPx,.166);
  // Some moving reference clips are centred on the torso and the face
  // actually leads it. Keep both values and record the discrepancy.
  const shifted=pigment&&Math.abs(pigment.x-axis)>.024*heightPx;
  const faceX=shifted?pigment.x:axis;
  const faceY=shifted?pigment.y+pigment.h/2:top+heightPx*.323;
  const profile={width,height,index,anchorX,anchorY,top,sole,axis,faceX,faceY,pigment,heightPx,inputs};
  const templates=chooseFeatures(image,profile);
  if(templates.length<4)reject('Not enough textured reference regions',{profile,templates});
  return {image,profile,templates};
}

// Anatomical bands are deliberately broad. Choose the most informative patch
// within each band via the structure tensor, contrast, opacity and separation.
// Only the reference is searched for landmarks. No per-source rectangles.
function chooseFeatures(image,{heightPx:H,top,axis,faceX,faceY}){
  const {width:w,height:h,rgba:a}=image,n=clamp(Math.round(H*.081),10,39),d=Math.floor(n/2);
  const regions=[
    ['faceL',-.062,.27,.047,.067],['faceR',.047,.27,.044,.067],
    ['chin',.002,.34,.04,.047],['crown',-.071,.078,.105,.057],
    ['shoulder',-.097,.435,.089,.053],['waist',.018,.534,.086,.059],
    ['ankleL',-.136,.925,.091,.06],['ankleR',.064,.919,.092,.06]
  ];
  const chosen=[];
  for (const [zone,cx,cy,rx,ry] of regions){
    let best=null;
    const head=['faceL','faceR','chin'].includes(zone);
    const mx=(head?faceX:axis)+H*cx,my=head?faceY+(cy-.323)*H:top+H*cy;
    for(let py=-4;py<=4;py++)for(let px=-4;px<=4;px++){
      const x=Math.round(mx+rx*H*px/4)-d,y=Math.round(my+ry*H*py/4)-d;
      if(x<1||y<1||x+n>=w||y+n>=h||chosen.some(({rect:r})=>Math.hypot(x-r.x,y-r.y)<n*.69))continue;
      let m=0,v=0,gx=0,gy=0,xy=0,count=0;
      for(let j=y;j<y+n;j++)for(let i=x;i<x+n;i++){
        const k=(j*w+i)*4;
        const val=gray(a,k),dx=gray(a,k+4)-gray(a,k-4),dy=gray(a,k+4*w)-gray(a,k-4*w);
        m+=val;v+=val*val;gx+=dx*dx;gy+=dy*dy;xy+=dx*dy;
        count+=+(a[k+3]>=144);
      }
      const size=n*n,coverage=count/size,contrast=Math.sqrt(Math.max(0,v/size-(m/size)**2));
      if(coverage<.56||contrast<9)continue;
      const corner=(gx*gy-xy*xy)/Math.max(1,(gx+gy)*size);
      const quality=(Math.sqrt(Math.max(0,corner))+contrast*.8)*coverage/(1+.038*(px*px+py*py));
      if(!best||quality>best.quality)best={zone,rect:{x,y,w:n,h:n},quality:round(quality),weight:zone.startsWith('face')?1.25:1};
    }
    if(best)chosen.push(best);
  }
  return chosen;
}

// Fast alignment at low resolution across the entire shot. Translation is
// searched around the upper body, so a moving weapon cannot set camera X.
function outline(frame,sole,reference=false){
  const {width:w,height:h,rgba:a}=frame,step=Math.max(1,Math.floor(h/155)),points=[];
  const bins=Math.ceil(h/step),rows=Array.from({length:bins},()=>[]);
  for(let y=0;y<sole;y+=step)for(let x=0;x<w;x+=step){
    const i=(w*y+x)*4,r=a[i],g=a[i+1],b=a[i+2];
    if(reference?a[i+3]<165:(g>Math.max(r,b)+3||r>200&&r-g>62&&b<117))continue;
    if(r>180&&r-g>60&&g>b+28)continue;
    rows[Math.floor(y/step)].push(x);
  }
  const first=rows.findIndex((row,i)=>row.length>=Math.max(2,h*.017/step)&&rows[i+1]?.length>=3);
  if(first<0||sole-first*step<h*.35)return null;
  const top=first*step,body=sole-top,heads=[];
  for(let j=first;j<rows.length;j++){
    const v=(j*step-top)/body;
    if(v>.13&&v<.36)heads.push(...rows[j]);
  }
  if(heads.length<8)return null;
  const center=quantile(heads,.62);
  for(let j=first;j<rows.length;j++)for(const x of rows[j]){
    const u=Math.round((x-center)/body*60),v=Math.round((j*step-top)/body*60);
    if(Math.abs(u)<=52&&v<=60)points.push(128*v+64+u);
  }
  return {mask:new Set(points),top,center,body};
}
export function rankFrames(frames,info,ref){
  const target=outline(ref.image,ref.profile.sole,true);
  if(!target)reject('Reference outline too small');
  const rank=[];
  for(let i=0;i<frames.length;i++){
    const f=frames[i],foot=info.contacts[i];
    if(foot?.sole==null||info.ground!=null&&Math.abs(foot.sole-info.ground)>f.height*.012)continue;
    const m=outline(f,foot.sole);
    if(!m)continue;
    let best=0,shift=0;
    for(let x=-6;x<=6;x++){
      let n=0;
      for(const p of target.mask)if(m.mask.has(p+x))n++;
      const score=n/(target.mask.size+m.mask.size-n);
      if(score>best){best=score;shift=x;}
    }
    rank.push({index:f.index,overlap:round(best),approx:round(m.body/ref.profile.heightPx),axis:round(m.center+m.body*((ref.profile.axis-target.center)/target.body+shift/60)),top:m.top,sole:foot.sole});
  }
  rank.sort((a,b)=>b.overlap-a.overlap||a.index-b.index);
  const shortlist=[];
  for(const r of rank){
    if(shortlist.length>=7)break;
    if(r.overlap<.52||r.overlap<rank[0].overlap-.108||shortlist.some(s=>Math.abs(s.index-r.index)<Math.max(1,Math.round(frames.length/29))))continue;
    shortlist.push(r);
  }
  return {rank,shortlist};
}

// Lip pigment is informative only if a compact, horizontally oriented component
// lies inside a skin surround in the *matched* face. The upper lip is a proxy for
// the philtrum. Unreliable pigment/face matches never set the axis on their own.
function lip(image,x,y,H,radius=.052) {
  const {width:w,height:h,rgba:a}=image;
  const r=Math.ceil(H*radius),s=2*r+1,l=Math.round(x)-r,t=Math.round(y)-r;
  if(l<0||t<0||l+s>w||t+s>h)return null;
  const mask=new Uint8Array(s*s);
  for(let j=0;j<s;j++)for(let i=0;i<s;i++){
    const k=((j+t)*w+l+i)*4;
    mask[j*s+i]=+(a[k]-Math.max(a[k+1],a[k+2])>70&&a[k+1]<140&&a[k+3]>175);
  }
  const {items,labels}=blobs(mask,s,s);
  const list=[];
  for(const c of items){
    if(c.w<H*.008||c.w>H*.052||c.h>c.w*.86||c.area<c.w*1.3||c.x<1||c.x+c.w>=s||c.y<1||c.y+c.h>=s
        ||Math.abs(t+c.y+c.h/2-y)>H*.052)continue;
    const patch=[];
    for(let j=c.y-1;j<=c.y+c.h;j++)for(let i=c.x-1;i<=c.x+c.w;i++){
      if(labels[j*s+i]===c.id)continue;
      const k=4*((t+j)*w+l+i);
      patch.push(+(a[k]>145&&a[k+1]>80&&a[k]>a[k+2]+8&&a[k+3]>210));
    }
    if(mean(patch)<.67)continue;
    const line=[];
    for(let j=c.y;j<c.y+Math.ceil(c.h*.35);j++){
      const xs=[];
      for(let i=c.x;i<c.x+c.w;i++)if(labels[j*s+i]===c.id)xs.push(l+i+.5);
      if(xs.length>c.w*.26)line.push(mean(xs));
    }
    if(line.length)list.push({x:round(median(line)),y:t+c.y,w:c.w,h:c.h,skin:round(mean(patch)),area:c.area});
  }
  list.sort((a,b)=>b.area-a.area);
  if(!list.length||list.length>1&&list[1].area>.55*list[0].area)return null;
  return list[0];
}

function boot(image,foot,H){
  const {width:w,height:h}=image,range=Math.max(2,Math.round(.005*H));
  let longest=0;
  for(const pad of foot.pads){
    let y=pad.bottom;
    for(let j=Math.min(h-1,pad.bottom+range);j>=pad.bottom-range&&j>=0;j--){
      let n=0;
      for(let x=pad.x;x<pad.x+pad.width;x++)n+=+high(image,j*w+x);
      if(n>=Math.max(2,pad.width*.24)){y=j+1;break;}
    }
    longest=Math.max(longest,y);
  }
  return longest||foot.sole;
}

function transfer(profile,img,s,dx,dy){
  const {anchorX,anchorY,width:refWidth,height:refHeight}=profile;
  const {width,height}=img;
  return spriteMath().transferAnchor({anchorX,anchorY,refWidth,refHeight,scale:s,dx,dy,width,height});
}

// Pairwise registration hypotheses. Choose the transform supported by the most
// high-scoring, spatially separated features. A bent limb must not dominate.
export function consensus(points,rough,H) {
  let best=null;
  const toler=Math.max(2.5,.015*H);
  const keep=points.filter(p=>p.score>=.68);
  for(const a of keep)for(const b of keep){
    const vx=b.u-a.u,vy=b.v-a.v,len=Math.hypot(vx,vy);
    if(len*rough<.29*H)continue;
    const s=(vx*(b.x-a.x)+vy*(b.y-a.y))/(len*len);
    if(Math.abs(s/rough-1)>.115)continue;
    const tx=(a.x+b.x-(a.u+b.u)*s)/2,ty=(a.y+b.y-(a.v+b.v)*s)/2;
    const residual=p=>Math.hypot(p.x-(p.u*s+tx),p.y-(p.v*s+ty));
    const group=keep.filter(p=>residual(p)<=toler);
    if(group.length<3)continue;
    const merit=group.reduce((n,p)=>n+p.score**2*(1-.41*(residual(p)/toler)**2),0);
    if(best&&merit<=best.merit)continue;
    best={merit,group};
  }
  if(!best)return null;
  const {group}=best;
  const u=mean(group.map(p=>p.u)),v=mean(group.map(p=>p.v)),x=mean(group.map(p=>p.x)),y=mean(group.map(p=>p.y));
  const s=group.reduce((n,p)=>n+(p.u-u)*(p.x-x)+(p.v-v)*(p.y-y),0)/group.reduce((n,p)=>n+(p.u-u)**2+(p.v-v)**2,0);
  const dx=x-u*s,dy=y-v*s;
  let span=0;
  for(const a of group)for(const b of group)span=Math.max(span,Math.hypot(a.u-b.u,a.v-b.v)*s/H);
  const errors=points.map(p=>round(Math.hypot(p.x-p.u*s-dx,p.y-p.v*s-dy)));
  return roundValues({scale:s,dx,dy,span,score:mean(group.map(p=>p.score)),used:group.map(p=>p.zone),
    ignored:points.filter(p=>!group.includes(p)).map(p=>p.zone),errors});
}
async function measurePose(ref,img,r,foot){
  const {templates,image:standard,profile:p}=ref,math=spriteMath(),H=p.heightPx*r.approx;
  const low=Math.max(.11,r.approx*.91),hi=Math.min(4,r.approx*1.09);
  const scale={min:round(low),max:round(hi),step:round(Math.max(.005,r.approx*.006))};
  if(low>hi)return {index:r.index,error:'SCALE_OUT_OF_RANGE'};
  const sil=math.fitSilhouetteFrame(standard,img,{mask:'raw',alphaThreshold:144,scale});
  if(sil.iou<.42)return {index:r.index,error:'SILHOUETTE_MISMATCH',sil};
  const seed={scale:sil.scale,positions:templates.map(({rect:t})=>({x:sil.dx+t.x*sil.scale,y:sil.dy+t.y*sil.scale}))};
  const fit=math.fitFeatureFrame(standard,img,{templates,scale,seed});
  const hits=fit.perTemplate.map((m,i)=>{
    const {zone,rect:t}=templates[i];
    return {zone,u:t.x+t.w/2,v:t.y+t.h/2,x:m.x+Math.round(t.w*fit.scale)/2,y:m.y+Math.round(t.h*fit.scale)/2,score:m.score};
  });
  const robust=consensus(hits,r.approx,H);
  const head=hits.filter(p=>['faceL','faceR','chin'].includes(p.zone)&&p.score>=.8);
  const result={index:r.index,sil:{...sil,confidence:math.silhouetteConfidence(sil.iou).confidence},
    feature:{scale:fit.scale,score:fit.score,residualPx:fit.residualPx,confidence:math.featureConfidence(fit.score,fit.residualPx).confidence,
      transferred:transfer(p,img,fit.scale,fit.dx,fit.dy)},hits,robust};
  if(!robust||robust.span<.29||head.length<2||robust.used.length<4||robust.score<.775)
    return {...result,error:'FEATURE_DISAGREEMENT'};
  // Cross-check a small local patch using the independent match primitive.
  const faceX=median(head.map(m=>m.x+(p.faceX-m.u)*fit.scale));
  const faceY=median(head.map(m=>m.y+(p.faceY-m.v)*fit.scale));
  // Validate pigment with a tighter patch below the eye line. A partially
  // occluded eye must not veto otherwise reliable mouth evidence.
  const size=Math.max(8,Math.round(.056*p.heightPx)),tall=Math.max(6,Math.round(.033*p.heightPx));
  const left=clamp(Math.round(p.faceX-size/2),0,p.width-size),up=clamp(Math.round(p.faceY-tall/2),0,p.height-tall);
  const patch=cut(standard,left,up,size,tall),unit=Math.round(size*fit.scale),headH=Math.round(tall*fit.scale),shape=await resized(patch,unit,headH);
  const mx=Math.round(faceX-(p.faceX-left)*fit.scale),my=Math.round(faceY-(p.faceY-up)*fit.scale);
  const reach=Math.max(4,Math.round(.017*H));
  const l=Math.max(0,mx-reach),t=Math.max(0,my-reach),w=Math.min(img.width-l,unit+2*reach),h=Math.min(img.height-t,headH+2*reach);
  if(w<unit||h<headH)return {...result,error:'FACE_OUTSIDE'};
  const ncc=math.matchTemplate(img,shape,{searchRect:{x:l,y:t,w,h}});
  const face=roundValues({x:faceX,y:faceY,score:mean(head.map(x=>x.score)),check:ncc.score??0});
  const checkX=ncc.found?ncc.x+(p.faceX-left)*(unit/size):faceX;
  const upperLip=lip(img,faceX,faceY,H);
  const top=crown(img,foot.sole,faceX,r.top);
  const sole=boot(img,foot,H);
  if(top==null||top===0||sole>=img.height)return {...result,face,upperLip,error:'CROWN_OR_FEET_CLIPPED'};
  const semantic=sole-top,byFeatures=robust.scale*p.heightPx,ratio=byFeatures/semantic;
  // Prefer an exact reference transfer when material and pose match. Otherwise
  // rely on the philtrum evidence, constrained by multiple face features.
  const samePose=sil.iou>.96&&fit.score>.94&&fit.residualPx<Math.max(2,H*.005);
  const reliableMouth=upperLip&&Math.abs(upperLip.x-faceX)<.022*H&&ncc.found&&ncc.score>.77;
  const axis=samePose?fit.scale*p.faceX+fit.dx:reliableMouth?upperLip.x:median([faceX,checkX]);
  const observation=roundValues({axis,sole,top,height:semantic,byFeatures,ratio,face,upperLip,checkX,
    method:samePose?'exact-transfer':reliableMouth?'lip-and-face':'face-only',ncc:ncc.found?ncc.score:0});
  const error=Math.abs(ratio-1)>.066?'HEIGHT_DISAGREEMENT':
    Math.abs(checkX-faceX)>.024*H||face.score<.84||!valid(axis,img.width)?'FACE_DISAGREEMENT':null;
  return {...result,observation,...(error?{error}:{})};
}

function finalize(anchors,height,frame,options,context){
  const {x,y,top}=anchors;
  if(!valid(x,frame.width)||!valid(y,frame.height)||!valid(top,y-24)||!(height>=24&&height<=frame.height*2))
    reject('Invalid calibration bounds',{anchors,height});
  const target=options.height??Math.round(context.reference?.heightPx??height);
  ensure(Number.isInteger(target)&&target>=24&&target<=2048,'Target height must be 24..2048 px','HEIGHT');
  const scale=target/height;
  ensure(scale<=1.000001,'Requested height exceeds measured native pixels. Choose a lower target.','UPSCALE');
  return {...context,source:roundValues({width:frame.width,height:frame.height,x,y,top,heightPx:height,
    anchorX:x/frame.width,anchorY:1-y/frame.height}),target:roundValues({heightPx:target,scale,percent:scale*100})};
}
export async function calibrate(frames,info,getClean,options={}){
  ensure(frames.length&&info.contacts?.length===frames.length,'Missing source/ground evidence');
  const heightFrom=options.heightFrom??'auto';
  ensure(['auto','features'].includes(heightFrom),'Use heightFrom auto or features');
  if(options.landmarks){
    ensure(heightFrom==='auto','Feature height requires a reference');
    const {frame,x,sole,top,heightPx}=options.landmarks;
    ensure(!options.reference&&frames.some(f=>f.index===frame),'Manual landmarks need an in-window frame and no reference','LANDMARKS');
    return finalize({x,y:sole,top},heightPx??sole-top,frames[0],options,{type:'manual',confidence:'manual',
      voted:[frame],warnings:['MANUAL_REFERENCE'],landmarks:options.landmarks});
  }
  if(!options.reference)reject('Supply a standing reference or a confirmed source frame with x, sole, top.');
  const ref=options.reference.profile?options.reference:await readReference(options.reference);
  const {rank,shortlist}=rankFrames(frames,info,ref);
  const evidence={type:'registered',reference:ref.profile,templates:ref.templates,rank,poses:[]};
  for(const r of shortlist){
    const pos=frames.findIndex(f=>f.index===r.index);
    const img=await getClean(r.index);
    try{
      evidence.poses.push(await measurePose(ref,img,r,info.contacts[pos]));
    }catch(e){
      if(!/模板|尺度|掩码|候选|搜索|特征|图像/.test(e.message))throw e;
      evidence.poses.push({index:r.index,error:'REGISTRATION_FAILED',message:e.message});
    }
  }
  const good=evidence.poses.filter(p=>!p.error),obs=good.map(p=>p.observation);
  if(!good.length)reject('No credible upright match. Use a reference closer in pose or supply confirmed landmarks.',evidence);
  const center=median(obs.map(p=>p.axis)),floor=median(obs.map(p=>p.sole)),H=median(obs.map(p=>p.height));
  const voters=good.filter(({observation:o})=>Math.abs(o.axis-center)<=Math.max(3,H*.006)&&Math.abs(o.sole-floor)<H*.009&&Math.abs(o.height-H)<H*.016);
  if(voters.length<2)reject('Fewer than two independent consistent reference poses.',evidence);
  const chosen=voters.map(p=>p.observation);
  const y=median(chosen.map(p=>p.sole)),top=median(chosen.map(p=>p.top)),x=median(chosen.map(p=>p.axis));
  const fromPairs=median(chosen.map(p=>p.byFeatures)),height=y-top;
  const warnings=[];
  if(ref.profile.faceX!==ref.profile.axis)warnings.push('REFERENCE_AXIS_OFFSET');
  if(Math.abs(fromPairs/height-1)>.034)warnings.push('FEATURE_HEIGHT_REVIEW');
  if(chosen.filter(o=>o.method==='face-only').length>chosen.length/2)warnings.push('FACE_WITHOUT_LIP');
  if(voters.length<3||median(voters.map(p=>p.sil.iou))<.7||median(voters.map(p=>p.robust.span))<.56)warnings.push('POSE_SUPPORT_REVIEW');
  if(info.ground!=null&&Math.abs(info.ground-y)>H*.015)reject('Fitted foot disagrees with the ground plane.',evidence);
  if(info.ground==null)warnings.push('GROUND_UNCHECKED');
  if(info.soleDistribution?.sd>H*.009)warnings.push('VARIABLE_STANCE');
  // The long-baseline estimate can directly drive output scale. Automatic
  // mode keeps the higher-resolution crown/contact measurement whenever
  // supported by texture. Very short or ambiguous baselines are not trusted.
  const usable=median(voters.map(p=>p.robust.span))>=.56&&voters.length>=3;
  if(heightFrom==='features'&&!usable)reject('Insufficient long feature baselines.',evidence);
  const featureDriven=heightFrom==='features'||(usable&&Math.abs(fromPairs/height-1)>.034);
  return finalize({x,y,top},featureDriven?fromPairs:height,frames[0],options,{
    heightFrom:featureDriven?'features':'crown-contact',observedHeight:height,
    ...evidence,voted:voters.map(p=>p.index),rejected:evidence.poses.filter(p=>!voters.includes(p)).map(p=>({index:p.index,reason:p.error||'POSE_OUTLIER'})),
    spread:{x:stats(chosen.map(p=>p.axis)),y:stats(chosen.map(p=>p.sole)),height:stats(chosen.map(p=>p.height)),
      featureHeight:stats(chosen.map(p=>p.byFeatures)),differencePct:round(100*(fromPairs/height-1))},
    confidence:warnings.length?'medium':'high',warnings});
}
