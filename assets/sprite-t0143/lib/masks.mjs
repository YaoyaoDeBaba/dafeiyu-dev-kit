import {ensure,clamp,round,quantile} from './base.mjs';

export const xywh=(l,t,r,b)=>({x:l,y:t,w:r-l,h:b-t});
export function bounds(mask,w,h,threshold=1) {
  let x0=w,x1=-1,y0=h,y1=-1,area=0;
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
    if(mask[i]<threshold)continue;
    if(x<x0)x0=x;if(x>x1)x1=x;
    if(y<y0)y0=y;if(y>y1)y1=y;
    area++;
  }
  return area?{...xywh(x0,y0,x1+1,y1+1),area}:null;
}
export function alpha(img){
  const a=new Uint8Array(img.width*img.height);
  for(let i=0;i<a.length;i++)a[i]=img.rgba[4*i+3];
  return a;
}
export function union(boxes){
  const nonempty=boxes.filter(Boolean);
  if(!nonempty.length)return null;
  return xywh(Math.min(...nonempty.map(b=>b.x)),Math.min(...nonempty.map(b=>b.y)),
    Math.max(...nonempty.map(b=>b.x+b.w)),Math.max(...nonempty.map(b=>b.y+b.h)));
}
// Exact 8-connected components. The BFS stream itself is the compact index
// list. References never escape the per-image cleanup stage.
export function blobs(mask,w,h,min=1){
  ensure(mask.length===w*h,'Mask shape');
  const labels=new Int32Array(w*h),pixels=new Int32Array(w*h),items=[];
  let end=0;
  for(let i=0;i<mask.length;i++){
    if(mask[i]<min||labels[i])continue;
    const start=end,id=items.length+1;
    let x0=w,x1=-1,y0=h,y1=-1,density=0,peak=0;
    labels[i]=id;pixels[end++]=i;
    for(let q=start;q<end;q++){
      const k=pixels[q],y=(k/w)|0,x=k-y*w;
      density+=mask[k];peak=Math.max(peak,mask[k]);
      if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      const l=x?x-1:0,r=x<w-1?x+1:x;
      for(let b=Math.max(0,y-1);b<=Math.min(h-1,y+1);b++){
        for(let j=b*w+l;j<=b*w+r;j++){
          if(labels[j]||mask[j]<min)continue;
          labels[j]=id;pixels[end++]=j;
        }
      }
    }
    items.push({id,start,end,area:end-start,peak,mass:density,...xywh(x0,y0,x1+1,y1+1)});
  }
  return {labels,pixels,items};
}
// Distance to non-zero seeds. A 3/4 chamfer avoids a directional bias toward
// axis-aligned hair and gives an inexpensive physical scale in source pixels.
export function distanceMap(mask,w,h){
  const a=new Uint16Array(mask.length);
  for(let i=0;i<a.length;i++)a[i]=mask[i]?0:60000;
  for(let i=0,y=0;y<h;y++)for(let x=0;x<w;x++,i++){
    if(!a[i])continue;
    let d=a[i];
    if(x)d=Math.min(d,a[i-1]+3);
    if(y){
      d=Math.min(d,a[i-w]+3);
      if(x)d=Math.min(d,a[i-w-1]+4);
      if(x<w-1)d=Math.min(d,a[i-w+1]+4);
    }
    a[i]=d;
  }
  for(let i=a.length-1,y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--,i--){
    if(!a[i])continue;
    let d=a[i];
    if(x<w-1)d=Math.min(d,a[i+1]+3);
    if(y<h-1){
      d=Math.min(d,a[i+w]+3);
      if(x)d=Math.min(d,a[i+w-1]+4);
      if(x<w-1)d=Math.min(d,a[i+w+1]+4);
    }
    a[i]=d;
  }
  return a;
}
export function integral(mask,w,h){
  const a=new Float64Array((w+1)*(h+1)),stride=w+1;
  for(let y=0,j=0;y<h;y++){
    let s=0;for(let x=0,i=(y+1)*stride+1;x<w;x++,j++,i++){s+=mask[j];a[i]=s+a[i-stride];}
  }
  return (l,t,r,b)=>{
    l=clamp(l,0,w);r=clamp(r,0,w);t=clamp(t,0,h)*stride;b=clamp(b,0,h)*stride;
    return a[r+b]+a[l+t]-a[l+b]-a[r+t];
  };
}
export function sampleEven(frames,n) {
  return n>=frames.length?frames:Array.from({length:n},(_,i)=>frames[Math.round((frames.length-1)*i/(n-1))]);
}
export function edgeContact(mask,w,h,threshold=32){
  const e={};
  for(const side of ['top','left','right','bottom']){
    const row=side==='top'||side==='bottom',size=row?w:h,
      start=side==='top'||side==='left'?0:row?w*(h-1):w-1,step=row?1:w;
    let first=-1,last=-1,count=0,max=0,sum=0;
    for(let k=0;k<size;k++){
      const a=mask[start+step*k];
      if(a>=threshold){if(first<0)first=k;last=k;count++;max=Math.max(a,max);sum+=a;}
    }
    if(count)e[side]={first,last,count,max,energy:round(sum/255,2)};
  }
  return e;
}
export function smooth(x,lo=0,hi=1){
  const t=clamp((x-lo)/(hi-lo));return t*t*(3-2*t);
}
export function limits(xs,p=.05){return [quantile(xs,p),quantile(xs,1-p)];}
