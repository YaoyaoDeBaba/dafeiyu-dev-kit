'use strict';
// Coordinate sketches below use the F07 800 x 720 review window, x=240 origin.
// Tracking is for mounting only; score labels are authored separately.
const seed={
  tie:[388,68,8,11],scalp:[383,42,8,12],eye:[403,205,8,15],ear:[340,207],chin:[434,265],jaw:[413,256],neck:[415,273],
  shoulderA:[381,301],shoulderB:[470,296],crestA:[351,340],crestB:[488,336],elbowA:[341,385],elbowB:[502,381],
  wristA:[328,436],wristB:[516,418],palmA:[324,458],grip:[524,440],guard:[547,464],blade:[598,525],tip:[731,687,11,15],
  waist:[432,361],buckle:[465,383],pelvis:[425,392],lap:[426,425],tab:[405,464],apron:[428,607,14,16],
  hipA:[407,473],kneeA:[385,539],ankleA:[343,652,5],heelA:[317,698,3],toeA:[359,703,3],
  hipB:[495,474],kneeB:[492,546],ankleB:[471,649,5],heelB:[448,688,3],toeB:[519,692,3],
  rearB:[475,463],fold:[362,474],flap:[390,447]
};
const W=1280,origin=240;
const pt=(x,y)=>4*(W*y+x+origin);
function seek(ref,now,[x,y,r=10,size=12]){
 let best=Infinity,move=[0,0];const samples=[];
 for(let j=-size;j<=size;j+=2)for(let i=-size;i<=size;i+=2)samples.push(pt(x+i,Math.min(719,Math.max(0,y+j))));
 for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++){
   const delta=4*(v*W+u);let err=(u*u+v*v)*1.3+Math.abs(u)+Math.abs(v);
   for(const i of samples){
     if(i+delta<0||i+delta+2>=now.length)continue;
     err+=Math.min(235,Math.abs(ref[i]-now[i+delta])+Math.abs(ref[i+1]-now[i+delta+1])+Math.abs(ref[i+2]-now[i+delta+2]));
     if(err>best)break;
   }
   if(err<best){best=err;move=[u,v]}
 }
 return [x+move[0],y+move[1]];
}
const anchored=(base,p,offset)=>[p[0]+offset[0]-base[0],p[1]+offset[1]-base[1]];
function track(f,raw,base){
 const b={};for(const [name,guide]of Object.entries(seed))b[name]=f?seek(base,raw,guide):guide.slice(0,2);
 // The eye socket is carried by the face, not by the darkest eyelash during a blink.
 b.eye=anchored(seed.ear,b.ear,seed.eye);
 for(let side of ['A','B'])for(let k of ['heel','toe'])b[k+side]=seed[k+side].slice(0,2);
 const ink=(x,y)=>{const i=pt(x,y);return raw[i+1]<62&&raw[i+1]-raw[i]<9};
 function row(y,l,r){
   const spans=[];let start;
   for(let x=l;x<=r;x++){
     if(x<r&&ink(x,y)){start??=x}
     else if(start!==undefined){spans.push([start,x]);start=undefined}
   }
   const [x,z]=spans.sort((a,b)=>b[1]-b[0]-a[1]+a[0])[0]||[l,r];return [Math.round((x+z)*.5),y]
 }
 function bottom(l,r,top,stop){
   for(let y=stop;y>=top;y--){
    let xs=[];for(let x=l;x<r;x++)if(ink(x,y))xs.push(x);
    if(xs.length>4)return [Math.round(xs[xs.length>>1]),y-2]
   }throw Error('lower contour '+f+','+l)
 }
 b.tailTop=[Math.round((row(183,210,323)[0]+row(240,210,317)[0])/2),215];b.tailMiddle=row(346,137,316);b.tailFork=row(423,80,234);
 b.curl=bottom(103,230,495,580);
 b.curl[0]=Math.round((row(b.curl[1]-10,119,245)[0]+row(b.curl[1]-6,119,245)[0])*.5);
 b.sweep=bottom(221,321,564,658);
 // Back knee and tabard trim become occluded. Carry them with their parent
 // instead of allowing a patch tracker to jump between two identical gold edges.
 b.kneeB=[b.hipB[0]-3,546+Math.round((b.hipB[1]-474)*.7)];
 b.apron=[428+Math.round((b.sweep[0]-275)*.58),607+Math.round((b.sweep[1]-627)*.14)];
 b.trail=[Math.round(.55*b.sweep[0]+.45*b.fold[0]),540];
 b.tabB=[508,584];
 b.spark=[b.blade[0]+59,b.blade[1]-28];
 return b
}
module.exports=track;
