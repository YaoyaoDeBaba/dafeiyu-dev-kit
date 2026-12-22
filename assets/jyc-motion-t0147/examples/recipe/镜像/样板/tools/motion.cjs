const {read,write,sha}=require('./io.cjs'),D=read('rig/runner.json'),r=require('../src/actor.js')(D);
let min=Infinity,bad=[],short={},hi={},blade=[],t=0,maxStep=0,last;
for(let i=0;i<=576;i++){
 let f=i/32,s=r.skin(f);min=Math.min(min,s.min);t+=s.indices.length/3;
 if(s.bad.length)bad.push([f,s.bad.length,s.bad[0]]);
 let visible=s.links.filter(l=>l.name==='blade'&&s.opacity[l.start]===1);if(visible.length!==1)blade.push(f);
 for(let [name,p]of Object.entries(D.parent)){
  let a=s.bones[name],b=s.bones[p];if(!b)continue;
  let d=Math.hypot(a[0]-b[0],a[1]-b[1]);
  short[name]=Math.min(short[name]??Infinity,d);hi[name]=Math.max(hi[name]??0,d);
  if(last)maxStep=Math.max(maxStep,Math.hypot(a[0]-last[name][0],a[1]-last[name][1]))
 }
 last=s.bones
}
let result={poses:577,triangles:t,min,bad,blade,short,hi,maxStep,holds:D.holds.map(f=>[f,JSON.stringify(r.pose(f))===JSON.stringify(r.pose(f+1))]),endpoints:[r.pose(0).bones.ankleA,r.pose(18).bones.ankleA]};
write('proof/geometry.json',result);console.log(t,min,bad.length,bad.slice(0,5),maxStep,short.ankleA,short.ankleB,short.wristA,short.grip);
if(bad.length||blade.length||Math.min(...Object.values(short))<1)throw Error('inspect');

