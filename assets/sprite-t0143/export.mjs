// Single affine sampling pass. All cells use the same phase, scale and reference
// point. Widths are integers but subject scale and translation are continuous.
import {byte,ensure,nameSafe,pad,sha,round,writeJson,write,hashFile} from './lib/base.mjs';
import {raster,put,save,read} from './lib/pixels.mjs';
import {alpha,bounds,union,edgeContact} from './lib/masks.mjs';

function axisLayout(start,end,pivot,scale,pad,fixed=null){
  // Align to actual 1% sliders *before* sampling instead of rounding metadata
  // after export. Include the anchor even if it lies outside the alpha box.
  const a=Math.max(0,(pivot-start)*scale),b=Math.max(0,(end-pivot)*scale);
  const minimum=Math.ceil(a+b+2*pad);
  let best=null;
  if(fixed!=null)ensure(Number.isInteger(fixed)&&fixed>=minimum&&fixed<=2048,
    'The requested cell height cannot fit all pixels plus the border. Need at least '+minimum+' px.','CELL_HEIGHT');
  for(let size=fixed??minimum;size<=(fixed??Math.min(2048,minimum+50));size++){
    for(let tick=1;tick<100;tick++){
      const point=size*tick/100,left=point-a,right=size-point-b;
      if(Math.min(left,right)<pad-1e-8)continue;
      const loss=(size-minimum)+.22*Math.abs(left-right)+(size%2)*.45;
      if(!best||loss<best.loss)best={size,tick,point,loss,before:left,after:right,offset:point-pivot*scale};
    }
    if(best&&best.loss<size+1-minimum)break;
  }
  if(fixed!=null&&!best)ensure(false,'No 0.01 anchor tick fits the requested height with the retained border.','CELL_HEIGHT');
  ensure(best,'Cannot fit one cell in the 2048 px budget. Reduce the requested height.','TEXTURE');
  return best;
}
export function buildLayout(boxes,cal,{padding=5,cols=6,cellHeight=null}={}){
  ensure(Number.isInteger(padding)&&padding>=4&&padding<=64,'Use 4..64 pixels of transparent border');
  const n=boxes.length,crop=union(boxes),src=cal.source,scale=cal.target.heightPx/src.heightPx;
  ensure(n>0&&boxes.every(b=>b&&b.w>0&&b.h>0),'Missing foreground in a selected frame','EMPTY');
  ensure(Number.isInteger(cols)&&cols>0&&n%cols===0&&n%6===0,'Incomplete sheet','COUNT');
  ensure(scale>0&&scale<=1.000001,'Invalid scale','UPSCALE');
  const x=axisLayout(crop.x,crop.x+crop.w,src.x,scale,padding);
  const y=axisLayout(crop.y,crop.y+crop.h,src.y,scale,padding,cellHeight);
  const rows=n/cols,width=x.size*cols,height=y.size*rows;
  ensure(width<=16384&&height<=16384&&width*height<=116e6,'Sheet exceeds the local editor memory budget; reduce target height or duration.','RESOURCE');
  const perPage=[Math.floor(2048/x.size),Math.floor(2048/y.size)];
  return {crop,sourceAnchor:{x:src.x,y:src.y},cropAnchor:{x:round(src.x-crop.x,6),y:round(src.y-crop.y,6)},
    transform:{sx:scale,sy:scale,tx:x.offset,ty:y.offset},pixels:{x:x.point,y:y.point},anchorX:x.tick/100,anchorY:(100-y.tick)/100,
    padding:{minimum:padding,left:round(x.before),right:round(x.after),top:round(y.before),bottom:round(y.after)},
    cellWidth:x.size,cellHeight:y.size,width,height,cols,rows,frameCount:n,
    estimatedPages:Math.ceil(cols/perPage[0])*Math.ceil(rows/perPage[1]),maxTexture:2048,
    kernel:'Lanczos3, associated RGB, one pass, transparent outside source, green overshoot guard',space:'source edges top-left; normalized anchor bottom-left'};
}
const sinc=x=>Math.abs(x)<1e-10?1:Math.sin(Math.PI*x)/(Math.PI*x);
function kernels(inSize,outSize,scale,offset) {
  const f=Math.min(1,scale),radius=3/f,taps=[];
  for(let t=0;t<outSize;t++){
    const src=(t+.5-offset)/scale-.5;
    const lo=Math.ceil(src-radius),hi=Math.floor(src+radius);
    const first=Math.max(0,lo),count=Math.max(0,Math.min(inSize-1,hi)-first+1);
    const weights=new Float64Array(count);
    let sum=0;
    for(let j=lo;j<=hi;j++){
      const x=(src-j)*f,k=sinc(x)*sinc(x/3);
      sum+=k;
      if(j>=0&&j<inSize)weights[j-first]=k;
    }
    // Include the zero samples beyond the frame in the denominator.
    for(let j=0;j<count;j++)weights[j]/=sum;
    taps.push({first,count,weights});
  }
  return taps;
}
export function sampler(width,height,outW,outH,{sx,sy,tx,ty}){
  ensure([width,height,outW,outH].every(x=>Number.isInteger(x)&&x>0)&&
    [sx,sy,tx,ty].every(Number.isFinite)&&sx>0&&sy>0,'Invalid resampling geometry');
  const hor=kernels(width,outW,sx,tx),ver=kernels(height,outH,sy,ty);
  const tmp=new Float32Array(outW*height*4);
  return function render(im){
    ensure(im.width===width&&im.height===height&&im.rgba?.length===width*height*4,'Sampler expects fixed frame size');
    const q=raster(outW,outH),a=im.rgba,d=q.rgba;
    for(let x=0;x<outW;x++){
      const {first,count,weights}=hor[x];
      for(let y=0;y<height;y++){
        let R=0,G=0,B=0,A=0;
        for(let i=0,k=(y*width+first)*4;i<count;i++,k+=4){
          const alpha=a[k+3];if(!alpha)continue;
          const v=weights[i]*alpha;
          A+=v;R+=v*a[k];G+=v*a[k+1];B+=v*a[k+2];
        }
        const p=(y*outW+x)*4;
        tmp[p]=R;tmp[p+1]=G;tmp[p+2]=B;tmp[p+3]=A;
      }
    }
    for(let y=0;y<outH;y++){
      const {first,count,weights}=ver[y];
      for(let x=0;x<outW;x++){
        let R=0,G=0,B=0,A=0;
        for(let j=0,k=(first*outW+x)*4;j<count;j++,k+=outW*4){
          const v=weights[j];
          R+=tmp[k]*v;G+=tmp[k+1]*v;B+=tmp[k+2]*v;A+=tmp[k+3]*v;
        }
        if(A<.5)continue;
        const p=(y*outW+x)*4;
        d[p]=byte(R/A);d[p+1]=byte(G/A);d[p+2]=byte(B/A);d[p+3]=byte(A);
      }
    }
    return q;
  };
}
export const frameName=(name,i)=>name+'_'+pad(i,4)+'.png';
export const nativeName=i=>'F'+pad(i,4)+'.png';
// Negative sinc lobes can synthesize green peaks even when *all* source
// pixels passed the de-spill check. Constrain only this new chroma excess.
export function limitRinging(sprite){
  const a=sprite.rgba;let pixels=0,energy=0;
  for(let i=0;i<a.length;i+=4){
    if(!a[i+3])continue;
    const max=Math.max(a[i],a[i+2])+8;
    if(a[i+1]>max){
      pixels++;energy+=(a[i+1]-max)*a[i+3];a[i+1]=max;
    }
  }
  return {pixels,energy};
}
export function sheetMeta(name,layout,job,cal,plan,source){
  const {cols,rows,frameCount,cellWidth,cellHeight,anchorX,anchorY}=layout;
  return {name:nameSafe(name),tag:'Characters',tagLabel:'角色',cols,rows,frameCount,cellWidth,cellHeight,
    scale:cal.target.percent,anchorX,anchorY,fps:plan.fps,frameRate:plan.fps,loop:job.mode==='loop',
    sourceName:source.name,sourceKind:'video'};
}
export async function writeSheet({out,job,plan,cal,rows,source}){
  const layout=buildLayout(rows.map(r=>r.report.box),cal,job);
  const {cellWidth:w,cellHeight:h,cols,rows:rowCount}=layout;
  const render=sampler(source.width,source.height,w,h,layout.transform);
  const sheet=raster(layout.width,layout.height);
  const stem=job.name+'_'+cols+'x'+rowCount,meta=sheetMeta(job.name,layout,job,cal,plan,source);
  writeJson(out+'/layout.json',layout);
  const map=[];
  for(let i=0;i<rows.length;i++){
    const {file,report,hash}=rows[i],frame=await read(out+'/'+file);
    ensure(sha(frame.rgba)===hash,'Native frame is damaged: '+file,'PIXELS');
    const sprite=render(frame),ringing=limitRinging(sprite),mask=alpha(sprite),box=bounds(mask,w,h);
    ensure(box&&Object.keys(edgeContact(mask,w,h,1)).length===0,'New edge contact or missing foreground '+i,'CLIPPING');
    const col=i%cols,row=Math.floor(i/cols),target='frames/'+frameName(job.name,i);
    put(sheet,sprite,col*w,row*h);
    await save(out+'/'+target,sprite);
    map.push({output:i,col,row,time:round(i/plan.fps,6),source:report.index,pts:report.pts,native:file,nativeRGBA:hash,
      file:target,rgba:sha(sprite.rgba),box,ringing,inputContact:Object.keys(report.edge)});
  }
  const sheetPNG='sheet/'+stem+'.png',sheetJSON='sheet/'+stem+'.meta.json';
  const file=await save(out+'/'+sheetPNG,sheet);
  writeJson(out+'/'+sheetJSON,meta);
  writeJson(out+'/map.json',map);
  write(out+'/map.csv',['output,row,col,output_seconds,source,source_pts,frame,native',...map.map(o=>
    [o.output,o.row,o.col,o.time,o.source,o.pts,o.file,o.native].join(','))].join('\n')+'\n');
  return {layout,meta,map,sheetPNG,sheetJSON,sha256:hashFile(file),rgba:sha(sheet.rgba)};
}
