// Cleanup is deliberately reversible at the measurement level. Every rejected
// region has a bounding box, affected count, alpha sum and supporting evidence.
import { ensure, clamp, round, median, quantile, stats, byte } from './lib/base.mjs';
import { watermarkModule } from './lib/upstream.mjs';
import { alpha, blobs, bounds, distanceMap, edgeContact, integral, sampleEven, smooth, xywh } from './lib/masks.mjs';
import { material } from './matte.mjs';

const boxOf=({x,y,w,h})=>({x,y,w,h});
const seq=n=>Array.from({length:n},(_,i)=>i);
const clear=(out,i)=>{i*=4;out[i]=out[i+1]=out[i+2]=out[i+3]=0;};
const region=()=>({l:Infinity,t:Infinity,r:0,b:0,count:0,mass:0});
function include(area,x,y,v){
  area.l=Math.min(x,area.l);area.t=Math.min(y,area.t);area.r=Math.max(x+1,area.r);area.b=Math.max(y+1,area.b);
  area.count++;area.mass+=v;
}
function decision(name,e,confidence,why,details={}){
  return {name,action:'remove',confidence,box:e.count?xywh(e.l,e.t,e.r,e.b):null,
    area:e.count,removedAlpha:e.mass,reason:why,...details};
}
// Find wide, vertically supported runs of dark material, not just the
// lowest nonzero pixel. Count feet separately and report a boundary, not
// the center of the last covered pixel.
export function contacts(frame,plate){
  const {width:w,height:h,rgba:a}=frame;
  const start=Math.floor(h*.54),dark=new Uint8Array(w*h),solid=new Uint8Array(w*h);
  const offsets=[0,.005,.012,.018,.024,.032].map(r=>Math.round(h*r)*w);
  for(let i=(start-Math.ceil(h*.04))*w;i<solid.length;i++){
    const k=i*4,r=a[k],g=a[k+1],b=a[k+2],bg=plate[k+1],d=g-Math.max(r,b);
    dark[i]=+(d<=3&&g<Math.min(110,Math.max(46,bg*.46)));
    solid[i]=+(d<4&&(g<Math.min(121,Math.max(68,bg*.74))||r>g+20&&b>.58*g&&r<183));
  }
  const need=Math.max(3,Math.round(h*.012)),groups=[];
  for(let y=h-1;y>=start;y--){
    if(groups.length&&y<groups[0].y-h*.061)break;
    let left=-1;
    for(let x=0;x<=w;x++){
      const i=y*w+x;
      let score=0;
      if(x<w&&solid[i])for(const u of offsets)score+=dark[i-u];
      if(score>=3){
        if(left<0)left=x;
      }else if(left>=0){
        if(x-left>=need){
          const match=groups.find(o=>o.l<x+h*.014&&left<o.r+h*.014);
          if(match){
            if(y>=match.y-h*.016){match.l=Math.min(match.l,left);match.r=Math.max(match.r,x);}
            match.rows++;
          }else groups.push({l:left,r:x,y,rows:1});
        }
        left=-1;
      }
    }
  }
  const pads=groups.filter(g=>g.rows>=Math.max(2,Math.round(h*.006)))
    .map(g=>({x:g.l,width:g.r-g.l,bottom:g.y+1,supportRows:g.rows}));
  return {index:frame.index,pads,sole:pads.length?pads[0].bottom:null};
}
function findMarks(frames) {
  if(frames.length<2)return [];
  const probe=watermarkModule(),{width:w,height:h}=frames[0],samples=sampleEven(frames,9);
  const opts={alphaThreshold:8,colorTolerance:12,contrast:24,minPixels:64,minWidth:12,minHeight:8,maxRects:8};
  const scans=[samples];
  if(samples.length>5)scans.push(samples.filter((_,i)=>i%2===0),samples.filter((_,i)=>i%2===1));
  const candidates=[];
  for(const set of scans){
    const r=probe.detect(set.map(im=>({width:w,height:h,data:im.rgba})),null,opts);
    if(!r.ok)continue;
    for(const c of r.rects){
      if(Math.min(c.x,w-c.x-c.w)>w*.14||Math.min(c.y,h-c.y-c.h)>h*.14||c.w*c.h>w*h*.045||c.h<8||c.w<12)continue;
      if(c.confidence<.57||candidates.some(b=>Math.abs(b.x-c.x)<6&&Math.abs(b.y-c.y)<6))continue;
      // Never mask the rectangle wholesale. Build a temporal template and
      // allow only colors consistent with the static overlay to be removed.
      const px=Buffer.alloc(3*c.w*c.h);
      let green=0,ink=0,stable=0;
      for(let y=0,i=0;y<c.h;y++)for(let x=0;x<c.w;x++,i+=3){
        const v=((y+c.y)*w+x+c.x)*4;
        for(let k=0;k<3;k++)px[i+k]=byte(median(samples.map(f=>f.rgba[v+k])));
        let count=0;
        for(const f of samples)if(Math.abs(f.rgba[v]-px[i])+Math.abs(f.rgba[v+1]-px[i+1])+Math.abs(f.rgba[v+2]-px[i+2])<54)count++;
        if(count>=samples.length*.75)stable++;
        const d=px[i+1]-Math.max(px[i],px[i+2]);
        green+=+(d>10);ink+=+(d<2&&px[i+1]<60);
      }
      const a=c.w*c.h;
      const accepted=c.confidence>=.8&&c.w/c.h>=1.16&&c.w/c.h<=6&&stable/a>.77&&green/a>.36&&ink/a<.12;
      candidates.push({...boxOf(c),confidence:c.confidence,source:c.source,stability:round(stable/a),screenRatio:round(green/a),
        darkRatio:round(ink/a),accepted,px});
    }
  }
  return candidates.filter(c=>!candidates.some(d=>c!==d&&d.accepted&&c.w*c.h<d.w*d.h
    &&c.x>=d.x&&c.y>=d.y&&c.x+c.w<=d.x+d.w&&c.y+c.h<=d.y+d.h));
}
export function prepareCleanup(frames,matte,options={}){
  const {width:w,height:h}=matte;
  const ground=options.ground??'auto';
  ensure(ground==='auto'||ground==='off'||Number.isFinite(ground)&&ground>=0&&ground<=h,'Ground must be auto, off or source Y');
  const points=frames.map(f=>contacts(f,matte.plate));
  const soles=points.map(x=>x.sole).filter(x=>x!==null);
  const band=stats(soles);
  const near=quantile(soles,.82);
  const planted=points.filter(x=>x.sole!=null&&Math.abs(x.sole-near)<=h*.024);
  const reliable=planted.length>=Math.max(1,frames.length*.32)&&near>=h*.57;
  const line=ground==='off'?null:ground==='auto'?(reliable?Math.round(near):null):Math.round(ground);
  const marks=options.watermark===false?[]:findMarks(frames);
  const info={ground:line,policy:ground,coverage:round(planted.length/frames.length),sampleCount:frames.length,
    soleDistribution:band,contacts:points,marks:marks.map(({px,...c})=>c),
    warnings:ground==='auto'&&!reliable?['GROUND_UNCERTAIN']:[]};
  return {width:w,height:h,marks,line,info};
}
function removeMarks(im,frame,state,log) {
  const {width:w,rgba:a}=im,p=frame.rgba;
  for(const mark of state.marks){
    const {x,y,w:W,h:H,accepted,px,confidence}=mark;
    if(!accepted){
      log.push({name:'corner',action:'review',reason:'uncertain static overlay',confidence,box:boxOf(mark),removedAlpha:0});
      continue;
    }
    const e=region();
    let intersect=0;
    for(let v=0,k=0;v<H;v++)for(let u=0;u<W;u++,k+=3){
      const i=(v+y)*w+x+u,j=i*4;
      if(!a[j+3])continue;
      const residual=Math.abs(p[j]-px[k])+Math.abs(p[j+1]-px[k+1])+Math.abs(p[j+2]-px[k+2]);
      if(residual>64||p[j]>p[j+1]+22||p[j+1]<42&&p[j+1]-Math.max(p[j],p[j+2])<6){intersect++;continue;}
      include(e,u+x,v+y,a[j+3]);clear(a,i);
    }
    log.push(decision('corner',e,confidence,'stable corner template; changed or saturated pixels excluded',
      {template:boxOf(mark),protectedPixels:intersect}));
  }
}
// Mirror correlation is reported even if the reflection is too weak to
// classify. The directional/horizontal evidence is independent of chroma.
function mirror(frame,plate,line){
  const {width:w,height:h,rgba:p}=frame;
  const maxOffset=Math.min(line,h-line,Math.ceil(h*.064));
  let sw=0,sx=0,sy=0,xx=0,xy=0,yy=0;
  for(let d=2;d<maxOffset;d++)for(let x=1;x<w-1;x+=2){
    const i=4*((line-1-d)*w+x),j=4*((line+d)*w+x);
    const a=Math.max(0,plate[i+1]-p[i+1]),b=Math.max(0,plate[j+1]-p[j+1]);
    if(a<5&&b<5)continue;
    sw++;sx+=a;sy+=b;xx+=a*a;xy+=a*b;yy+=b*b;
  }
  return round((sw*xy-sx*sy)/Math.sqrt(Math.max(1,(sw*xx-sx*sx)*(sw*yy-sy*sy))));
}
function removeFloor(im,frame,state,matte,log,measurement) {
  const {line}=state,{width:w,height:h,rgba:p}=frame,{rgba:a,kind}=im;
  if(line==null)return null;
  const near=measurement?.sole&&Math.abs(measurement.sole-line)<h*.036;
  const yFoot=near?measurement.sole:line;
  const yBase=Math.max(0,Math.floor(Math.min(yFoot,line)-h*.069));
  const q=matte.plate,k=Math.max(.45,h/834);
  const seeds=new Uint8Array(w*h),flame=new Uint8Array(w*h),inkSupport=new Uint8Array(w*h);
  const widths=new Uint32Array(h),hotWidths=new Float64Array(h);
  for(let i=Math.max(0,yBase-Math.ceil(h*.055))*w;i<w*h;i++){
    const j=i*4,r=p[j],g=p[j+1],b=p[j+2],bg=q[j+1],d=g-Math.max(r,b);
    const y=(i/w)|0;
    const deep=d<3&&g<Math.max(43,bg*.59)&&(g-b<12||d<-7||g<26);
    const neutral=d<=3&&Math.abs(g-b)<11&&Math.abs(g-r)<18;
    const trim=d<-8&&g<Math.min(128,bg*.92)&&(b>g*.62||g<bg*.63);
    const boot=deep||trim||neutral;
    if(d<4&&g<Math.min(78,bg*.52)&&(g-b<20||d<-24))inkSupport[i]=1;
    // Exclude dark contact fringes below the supported sole.
    if(y<=yFoot+1&&boot&&!(y>yFoot-24*k&&d>-6&&g-b>10))seeds[i]=1;
    if(r>195&&r-g>24&&(b>103||g-b<34||g>167))flame[i]=1;
    if(!boot&&d<8&&r>q[j]+20&&g>bg*.68){
      widths[y]++;
      if(g-b>30)hotWidths[y]+=(r-q[j])*.015;
    }
  }
  const upper=Math.max(yBase,Math.floor(yFoot-h*.025)),lower=Math.min(h-1,Math.ceil(line+h*.038));
  let ridge=upper,best=0;
  for(let y=upper;y<=lower;y++){
    const t=Math.round(5*k),score=hotWidths[y]-.38*(hotWidths[y-t]||0)-.38*(hotWidths[y+t]||0);
    if(score>best){ridge=y;best=score;}
  }
  const flat=widths[ridge]>=Math.max(12,w*.065),reach=distanceMap(seeds,w,h),bright=integral(flame,w,h);
  const limit=flat?ridge-Math.round(3*k):Math.round(yFoot+2*k);
  const trail=new Uint8Array(w*h);
  for(let y=Math.max(0,yBase-Math.round(30*k));y<=Math.min(h-1,limit);y++){
    for(let x=0;x<w;x++){
      const i=y*w+x;
      if(!flame[i])continue;
      const j=i*4;
      if(flat&&y>limit-h*.019&&p[j+1]-p[j+2]>21&&p[j]<225)continue;
      if(y<yBase){trail[i]=1;continue;}
      const rad=Math.max(2,Math.round(k*6));
      for(let v=Math.max(0,y-rad);v<y&&!trail[i];v++){
        for(let u=Math.max(0,x-rad);u<=Math.min(w-1,x+rad);u++)if(trail[v*w+u]){trail[i]=1;break;}
      }
    }
  }
  const flameDist=distanceMap(trail,w,h);
  const vertical=integral(seeds,w,h),supportArea=integral(inkSupport,w,h);
  const corr=mirror(frame,q,line);
  const under=region(),shadow=region(),reflection=region();
  for(let y=yBase;y<h;y++){
    const dx=Math.round(28*k),dy=Math.round(27*k);
    for(let x=0;x<w;x++){
      const i=y*w+x,j=i*4,A=a[j+3];if(!A)continue;
      const r=p[j],g=p[j+1],b=p[j+2],d=g-Math.max(r,b),bg=q[j+1];
      const nearSolid=reach[i]/3;
      const hotReach=flameDist[i]/3;
      const falloff=flat&&y>=limit-3*k&&hotReach<=11*k&&g-b>24&&r>g+5&&r>139&&g>70;
      const sx=Math.max(3,Math.round((g-b<24||d<-29?10:6)*k)),sy=Math.round(27*k);
      const verticalInk=supportArea(x-sx,y-sy,x+sx+1,y+1);
      const onPlane=y>Math.max(yFoot-h*.038,Math.min(ridge,yFoot)-h*.027);
      const reflected=flat&&onPlane&&(g-b>19||d>7)&&verticalInk<Math.max(6,13*k*k)&&
        (g>bg*.51||d>-7||g-b>30&&d>-28&&g>61)&&hotReach>1.8*k;
      if(!falloff&&!reflected&&seeds[i]&&y<=yFoot)continue;
      const below=y>Math.max(yFoot,line)+Math.max(2,k*3);
      // Distinct, unreflected material can cross the ground. Unknown pieces
      // stay visible unless a mirrored structure or flat light ridge supports removal.
      if(below&&kind[i]===material.ink&&d<1&&g<bg*.53&&corr<.42)continue;
      const supported=bright(x-dx,y-dy,x+dx+1,y-Math.round(12*k))>Math.max(3,14*k*k);
      const hot=kind[i]===material.ember||r>g+17||r>160;
      const allowedHalo=clamp((limit-y)*.55,2*k,23*k);
      const hotWeight=hot?Math.max(1-smooth(y,yBase,yBase+16*k),
        (1-smooth(hotReach,allowedHalo*.23,allowedHalo))*(1-smooth(y,limit-2*k,limit+1.5*k))*(supported||hotReach<3*k?1:.6)):0;
      const materialNear=nearSolid<=Math.max(1.4,2.4*k)&&y<=yFoot+1;
      const dark=d<=3&&g<bg*.55&&(g-b<16||r>g+8);
      const verts=vertical(x-2,y-Math.round(13*k),x+3,y);
      // Embroidered cloth or a greave may extend into the contact band.
      // Its bounded highlight is separated from the horizontal ridge.
      if(y<yFoot-.025*h&&(!flat||y<ridge-.017*h)&&
        (d<-8&&b>g*.45&&nearSolid<13*k||d<=4&&g-b<15&&nearSolid<5*k))continue;
      const cloth=(d<-10&&r>g+10&&b>g*.58&&nearSolid<8*k&&verts>11*k&&y<=yFoot);
      const amberReflection=flat&&y>=limit-5*k&&g-b>21&&r<224&&g>bg*.68&&hotReach<26*k&&verticalInk<16*k*k;
      const skinOfShadow=y>yFoot-25*k&&((g-b>11&&d>-6&&g>27)||(g-b>22&&d>-9)||(g-b>30&&d>-22&&g>bg*.86&&r<150))&&
        (verts<18*k||g-b>24||d>5&&g-b>15);
      if(falloff||skinOfShadow||reflected||amberReflection){
        const keep=byte(A*(falloff||reflected?hotWeight:0)*(amberReflection?1-smooth(hotReach,0,1.92*k):1));
        if(keep<A){include(falloff||reflected?reflection:shadow,x,y,A-keep);if(keep)a[j+3]=keep;else clear(a,i);}
        continue;
      }
      if(cloth)continue;
      if(r>g+22&&g<bg*.71&&nearSolid<3*k&&!below)continue;
      const rim=nearSolid<=Math.max(1.5,3*k)&&y<=yFoot&&g-b<25&&d<=17;
      if(rim&&(r>g-5&&d<5||g-b<15||g<bg*.60))continue;
      const glint=(d<0&&b>g*.68||r>g+18)&&nearSolid<4*k&&y<yFoot&&verts>5*k;
      if(hotWeight>=1||glint||materialNear&&(dark||d<=2&&verts>12*k&&g-b<22))continue;
      if(y<yFoot-35*k&&d<2&&reach[i]<15*k)continue;
      if(y<yFoot-14*k&&!flat&&kind[i]===material.ember&&r>g+18)continue;
      // A softly supported edge touches the foot. Attenuate across a narrow
      // band; unsupported green/brown under the foot is part of the floor.
      let keep=byte(A*hotWeight);
      if(materialNear&&g-b<23&&d<17&&y<yFoot&&nearSolid<=1.45*k)keep=Math.max(keep,byte(A*.9));
      if(materialNear&&d<11&&g<bg*.8&&y<=yFoot&&verts>6*k){
        keep=Math.max(keep,byte(A*(1-smooth(d,1,11))*(1-smooth(nearSolid,.6,2.5*k))*(1-smooth(g-b,13,32))));
      }
      if(keep===A)continue;
      if(keep<8)keep=0;
      const e=below?under:g<bg*.84?shadow:reflection;
      include(e,x,y,A-keep);
      if(keep)a[j+3]=keep;else clear(a,i);
    }
  }
  const evidence={line,sole:yFoot,flat,ridge:flat?ridge:null,ridgeWidth:widths[ridge],mirror:corr,near};
  for(const [tag,e] of [['shadow',shadow],['reflected-light',reflection],['under-plane',under]]){
    if(e.count)log.push(decision(tag,e,near?.95:.82,'contact plane, vertical material support and horizontal light profile',evidence));
  }
  return evidence;
}

// Remove isolated, chroma-contaminated teeth after the support mask cut.
// This is one-sided, never extends onto the floor, and skips thin dark
// strokes and the fractional glow. Crisp mode bypasses this antialias pass.
function smoothContact(im,frame,state,log) {
  const {width:w,height:h,rgba:a,kind}=im,p=frame.rgba;
  const base=Buffer.from(a),e=region();
  for(let i=w+1;i<w*(h-1)-1;i++){
    const j=i*4,A=base[j+3];if(!A||kind[i]===material.ember||kind[i]===material.mist)continue;
    const r=p[j],g=p[j+1],b=p[j+2],x=i%w,y=(i/w)|0;
    if(x===0||x===w-1||g<25||r-g>35||g-b<8)continue;
    const nearFloor=state.line!=null&&y>state.line-.055*h;
    if(!nearFloor&&(r-g>8||g-b<13||g<46))continue;
    if(base[j-4]>200&&base[j+4]>200&&base[j-w*4]>200&&base[j+w*4]>200)continue;
    let mass=0,min=255,axial=0,near=0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(!dy&&!dx)continue;
      const v=base[4*(i+dy*w+dx)+3];mass+=v;
      if(!dy||!dx){axial+=v;min=Math.min(min,v);}
      if(v>160)near++;
    }
    if(min>93||near>=6)continue;
    const coverage=(axial+mass)/12;
    let keep=byte(A+(coverage-A)*(nearFloor?.82:.6));
    if(near<3&&nearFloor)keep=Math.min(keep,byte(coverage*.38));
    if(keep<9)keep=0;
    if(keep>=A)continue;
    include(e,x,y,A-keep);if(keep)a[j+3]=keep;else clear(a,i);
  }
  if(e.count)log.push(decision('edge',e,.85,'antialias isolated contaminated silhouette pixels'));
}
function temporalEvidence(item,neighbors){
  if(!neighbors?.length)return {tested:0,present:0,sameSite:0};
  let present=0,sameSite=0;
  for(const {width:w,height:h,rgba:a} of neighbors){
    const r=Math.max(3,Math.ceil(h*.016));
    let hit=false,exact=false;
    const dx=Math.max(1,Math.floor(item.w/10)),dy=Math.max(1,Math.floor(item.h/10));
    outer:for(let y=Math.max(item.y-r,0);y<Math.min(item.y+item.h+r,h);y+=dy){
      for(let x=Math.max(item.x-r,0);x<Math.min(item.x+item.w+r,w);x+=dx){
        const i=(y*w+x)*4;
        if(a[i+1]-Math.max(a[i],a[i+2])>6)continue;
        hit=true;
        if(x>=item.x&&x<item.x+item.w&&y>=item.y&&y<item.y+item.h){exact=true;break outer;}
      }
    }
    present+=+hit;sameSite+=+exact;
  }
  return {tested:neighbors.length,present,sameSite};
}
function removeResidue(im,neighbors,log){
  const {width:w,height:h,rgba:a,kind}=im;
  const {items,labels,pixels}=blobs(alpha(im),w,h);
  items.sort((a,b)=>b.mass-a.mass);
  const dominant=items[0];
  if(!dominant)return {components:0,deleted:0,kept:0,review:0};
  const main=new Uint8Array(w*h);
  for(let i=0;i<main.length;i++)main[i]=+(labels[i]===dominant.id);
  const dist=items.length>1?distanceMap(main,w,h):null;
  const scale=Math.max(.25,Math.min(w,h)/834);
  let deleted=0,kept=0,review=0;
  for(const item of items.slice(1)){
    let min=60000,high=0,warm=0,mist=0,solid=0;
    for(let pos=item.start;pos<item.end;pos++){
      const i=pixels[pos],j=i*4;
      min=Math.min(min,dist[i]);
      high+=+(a[j+3]>128);solid+=+(kind[i]===material.ink);
      warm+=+(kind[i]===material.ember||a[j]>a[j+1]+38&&a[j]>134);
      mist+=+(kind[i]===material.mist);
    }
    const gap=min/3,energy=item.mass/255;
    const active=temporalEvidence(item,neighbors);
    const resolvedTrail=warm>.8*item.area&&item.peak>40&&energy>=5*scale**2&&active.present>0;
    const fire=resolvedTrail||warm>.23*item.area&&item.peak>51&&energy>Math.max(1.5,4*scale**2);
    const soft=mist>.5*item.area&&energy>Math.max(3,28*scale**2);
    const wisp=gap<=Math.max(2.5,8*scale)&&(energy>.65||item.area>=4);
    const debris=energy<Math.max(1.65,5*scale**2)||item.peak<46||item.area<3;
    const far=gap>.046*h,stationary=active.tested>=2&&active.sameSite===active.tested;
    let action='keep',name='fragment',confidence=.8,reason='material detail';
    if(fire){name='spark';reason='warm, luminous and resolved';confidence=.94;}
    else if(wisp){name='wisp';reason='near connected contour';confidence=.93;}
    else if(soft){name='vapor';reason='coherent translucent region';confidence=.78;}
    else if(debris||far&&stationary&&energy<Math.max(4,22*scale**2)&&item.peak<171){
      name='residue';action='remove';reason=debris?'low area, low energy or subpixel peak':'isolated, faint, fixed location';
      confidence=debris?.98:.87;
    }else if(far||item.peak<95){
      action='review';reason='isolated but visible; retained for review';confidence=.47;
    }
    if(action==='remove'){
      for(let pos=item.start;pos<item.end;pos++)clear(a,pixels[pos]);deleted++;
    }else if(action==='review')review++;else kept++;
    log.push({name,action,confidence,reason,box:boxOf(item),area:item.area,alpha:item.mass,removedAlpha:action==='remove'?item.mass:0,
      peak:item.peak,alphaAbove128:high,solid,warm,mist,distance:round(gap,2),temporal:active});
  }
  return {components:items.length,dominant:{box:boxOf(dominant),area:dominant.area,energy:round(dominant.mass/255,1)},deleted,kept,review};
}
export function cleanFrame(keyed,frame,state,matte,neighbors=[]){
  const {width:w,height:h}=frame;
  const im={...keyed,rgba:Buffer.from(keyed.rgba)},log=[];
  const measurement=state.info.contacts.find(c=>c.index===frame.index)??contacts(frame,matte.plate);
  removeMarks(im,frame,state,log);
  const plane=removeFloor(im,frame,state,matte,log,measurement);
  if(matte.edge==='natural')smoothContact(im,frame,state,log);
  const parts=removeResidue(im,neighbors,log),a=alpha(im),box=bounds(a,w,h);
  let pre=0,post=0,fxEnergy=0,partial=0,fxPartial=0,fxHot=0,leak=0;
  for(let i=0,j=0;i<a.length;i++,j+=4){
    const A=a[i],p=im.rgba;pre+=keyed.rgba[j+3];post+=A;
    if(!A)continue;
    if(A<250)partial++;
    leak+=+(A>=16&&p[j+1]>Math.max(p[j],p[j+2])+8);
    if(im.kind[i]===material.ember||im.kind[i]===material.mist){
      fxEnergy+=A;fxPartial+=+(A<250);fxHot+=+(p[j]>220&&A>160);
    }
  }
  ensure(pre-post===log.reduce((v,r)=>v+r.removedAlpha,0),'Cleanup delta accounting mismatch','ACCOUNTING');
  return {width:w,height:h,rgba:im.rgba,index:frame.index,pts:frame.pts,kind:im.kind,
    report:{index:frame.index,pts:frame.pts,box,counters:im.counters,plane,parts,pre,post,fxEnergy,partial,fxPartial,fxHot,leak,
      edge:edgeContact(a,w,h),log}};
}
