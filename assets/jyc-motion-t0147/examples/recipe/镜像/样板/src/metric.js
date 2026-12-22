// Frozen before fitting. All measurements use the same 1112x834 orthographic film gate.
function measurement(){
 const width=1112,height=834,H=200,n=width*height;
 const round=x=>Math.round(x*1e4)/1e4,mid=a=>a.sort((u,v)=>u-v)[a.length>>1];
 function mask(a,source){
  let t=new Uint8Array(n);
  for(let y=48;y<773;y++)for(let x=150;x<1012;x++){
    const i=y*width+x,k=i*4;t[i]=source?+(a[k+1]-Math.max(a[k],a[k+2])<=6):+(a[k+3]>=128)
  }
  return t
 }
 function area(x,y){
   if(y<110||y>759||x<345||x>744)return false;
   if(y<500&&x<448)return false; // free hair and loose strands to left
   if(y>=420&&y<=600&&x>706)return false; // sword
   return true
 }
 function compare(a,b){
   let whole=[0,0],local=[0,0],all=[0,0];
   for(let y=48;y<773;y++)for(let x=150;x<1012;x++){
     let p=y*width+x;if(!(a[p]|b[p]))continue;
     const t=a[p]&b[p];all[0]+=t;all[1]++;
     if(area(x,y)){whole[0]+=t;whole[1]++}
     if(x>=495&&x<=750&&y>=135&&y<=424){local[0]+=t;local[1]++}
   }
   return {body:round(whole[0]/whole[1]),head:round(local[0]/local[1]),full:round(all[0]/all[1])}
 }
 function neck(buf,t,[x,y]){
   x=Math.round(x);y=Math.round(y);
   let gap=[],lines=[];
   for(let dx=-2;dx<=2;dx++){
    let row=0,longest=0;
    for(let v=y-3;v<=y+51;v++){const k=v*width+x+dx,u=k*4;
       const green=buf[u+1]-buf[u]>=18&&buf[u+1]-buf[u+2]>=23&&buf[u+1]>92;
       row=(!t[k]&&buf[u+3]<128||green)?row+1:0;longest=Math.max(row,longest)}
    gap.push(longest)
   }
   // Cross the shadow from pale cheek to neck to dark collar. Per-ray median over 3 pixels.
   for(let col of [-37,-31]){
     let spans=[];
     for(let d=-1;d<=1;d++){
      let X=x+col+d,cut=y-24;
      const red=v=>buf[4*(v*width+X)];
      while(cut<y+2&&red(cut)>=170)cut++;
      let end=cut;
      while(end<cut+46&&red(end)>95&&t[width*end+X])end++;
      spans.push([end-cut,cut,end])
     }
     let [length,jaw,edge]=spans.sort((a,b)=>a[0]-b[0])[1];lines.push({length,jaw,edge,x:x+col})
   }
   return {gap:mid(gap),middle:lines[0].length,front:lines[1].length,lines}
 }
 function diff(ref,out){
  return Object.fromEntries(['gap','middle','front'].map(k=>[k,Math.abs(ref[k]-out[k])]))
 }
 const joints='chin ear eye buckle shoulderA elbowA wristA fist shoulderB elbowB wristB grip kneeA ankleA kneeB ankleB'.split(' ');
 function score(ref,out,marks,actual){
  let a=mask(ref,true),b=mask(out,false),r=neck(ref,a,marks.points.chin),s=neck(out,b,actual.chin);
  let e=diff(r,s),iou=compare(a,b),j={};
  for(let name of joints)if(!marks.occluded.includes(name)){
    let p=marks.points[name],q=actual[name];j[name]=round(Math.hypot(p[0]-q[0],p[1]-q[1]))
  }
  let maxJoint=Math.max(...Object.values(j)),neckMax=Math.max(...Object.values(e));
  return {...iou,ref:r,out:s,error:e,joints:j,maxJoint,neckMax,pass:iou.body>=.90&&iou.head>=.85&&maxJoint<=8&&neckMax<=5}
 }
 return {mask,compare,area,neck,score,H,joints}
}
if(typeof module!=='undefined')module.exports=measurement();
