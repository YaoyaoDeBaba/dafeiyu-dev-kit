// QA only. All pixels are straight RGBA8. The shoe band is tied to the
// fixed standing scale and the fractional anchor, not to per-frame crops.
const rd=(x,n=5)=>+x.toFixed(n);
export function band(meta,height){
 const y=meta.cellHeight*(1-meta.anchorY);
 return {top:Math.max(0,Math.floor(y-.136*height)),bottom:Math.min(meta.cellHeight,Math.ceil(y+.045*height))};
}
export function difference(a,b,w,{top=0,bottom=a.length/(w*4)}={}){
 let novel=0,alpha=0,rgb=0,mass=0;
 for(let p=top*4*w;p<bottom*4*w;p+=4){
  const A=a[p+3],B=b[p+3];if(!A&&!B)continue;
  const c=Math.abs(A-B);let s=0;
  for(let t=0;t<3;t++)s+=Math.abs(a[p+t]*A-b[p+t]*B)/(3*255);
  novel+=+(c+s>=30);alpha+=c;rgb+=s;mass+=Math.max(A,B);
 }
 return {fraction:rd((alpha+rgb)/Math.max(mass,1)),alpha:rd(alpha/255,3),rgb:rd(rgb/255,3),changed:novel,area:rd(mass/255,3)};
}
export function feet(d,{cellWidth:w},b,depth){
 const levels=Array(w).fill(0);
 for(let y=b.top;y<b.bottom;y++)for(let x=0;x<w;x++)if(d[4*(w*y+x)+3]>=128)levels[x]++;
 const occupied=levels.map((v,x)=>v?x:-1).filter(x=>x>=0);
 if(occupied.length<10)return null;
 const l=occupied[0],h=occupied.at(-1)+1;
 let min=Infinity,split=-1;
 for(let k=l+Math.ceil(.24*(h-l));k<=h-.24*(h-l);k++){
   const penalty=levels[k-1]+levels[k]+.04*Math.abs(k-(l+h)/2);
   if(penalty<min){min=penalty;split=k}
 }
 const pts=[];
 for(const [left,right] of [[l,split],[split,h]]){
   let y0=b.bottom;
   for(let y=b.top;y<b.bottom;y++)for(let x=left;x<right;x++)if(d[4*(w*y+x)+3]>=128&&(y0===b.bottom||y>y0))y0=y;
   if(y0===b.bottom)return null;
   let mx=0,my=0,m=0;
   for(let y=Math.max(b.top,y0-depth+1);y<=y0;y++)for(let x=left;x<right;x++){
     const a=d[4*(w*y+x)+3]/255;m+=a;mx+=(x+.5)*a;my+=(y+.5)*a;
   }
   pts.push({x:rd(mx/m,4),y:rd(my/m,4),sole:y0+1,area:rd(m,3)});
 }
 // Crossing projections need not imply touching. Test the actual cut
 // on each scanline, including the lower contour.
 for(let y=b.top;y<b.bottom;y++){
   const q=4*(w*y+split)+3;
   if(d[q]>=128&&d[q-4]>=128)return null;
 }
 return {pts,split};
}
export function pair(a,b,meta,height){
 const zone=band(meta,height),full=difference(a,b,meta.cellWidth),shoe=difference(a,b,meta.cellWidth,zone);
 // The toe rotates while the heel stays planted. Measure both the
 // bottom rim and the body of each shoe. Reject an unresolved split.
 const depths=[.03,.04,.06].map(s=>Math.max(2,Math.round(height*s)));
 const shifts=depths.map(depth=>{
   const p=feet(a,meta,zone,depth),q=feet(b,meta,zone,depth);
   return p&&q?p.pts.map(({x,y},j)=>rd(Math.hypot(x-q.pts[j].x,y-q.pts[j].y),4)):null;
 });
 const splitOK=shifts.every(Boolean);
 const footShift=splitOK?Math.max(...shifts.flat()):null;
 const identical=a.equals(b);
 const failures=[];
 if(identical)failures.push('duplicate');
 if(full.fraction<.02)failures.push('pose');
 if(shoe.fraction<.025)failures.push('shoe');
 if(!splitOK)failures.push('ambiguous');
 else if(footShift<.00225*height)failures.push('centroid');
 return {identical,full,shoe,depths,shifts,footShift,splitOK,failures,stall:failures.length>0};
}
export function cycle(cells,sources,meta,height){
 const pairs=cells.map((v,j)=>({i:j,from:sources[j],to:sources[(j+1)%cells.length],seam:j===cells.length-1,...pair(v,cells[(j+1)%cells.length],meta,height)}));
 const stat=f=>{const d=pairs.map(f).filter(Number.isFinite).sort((a,b)=>a-b);if(!d.length)return null;return {min:d[0],median:rd((d[(d.length-1)>>1]+d[d.length>>1])/2),max:d.at(-1)}};
 return {shoeBand:band(meta,height),length:pairs.length,identical:pairs.filter(r=>r.identical).length,stalls:pairs.filter(r=>r.stall).length,ambiguous:pairs.filter(p=>!p.splitOK).length,
     full:stat(p=>p.full.fraction),shoe:stat(p=>p.shoe.fraction),shift:stat(p=>p.footShift),shoeChanged:stat(p=>p.shoe.changed),pairs};
}
