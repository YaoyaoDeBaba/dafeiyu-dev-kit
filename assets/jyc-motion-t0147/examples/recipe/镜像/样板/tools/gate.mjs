import I from './io.cjs';import {init} from './poses.mjs';
const {read,write,sha,keys}=I;
export default async function(o){
 const locks=read('stage0/LOCK.json');
 for(let [p,h]of Object.entries(locks))if(sha(p)!==h)throw Error(p+' unlocked');
 await init(o);await o.ev(o.read('src/inspect.js')+';true');
 const data=read('stage1/stills.json'),e=read('stage0/erratum.json');let summary={};
 for(let f of keys){
  const m=data[f],j={...m.joints},raw=m.maxJoint;
  if(f===e.frame)j.ankleB=Math.hypot(...m.pose.ankleB.map((z,i)=>z-e.relabel[i]));
  const max=Math.max(...Object.values(j)),d=await o.ev('inspect(A,'+f+')');
  let pass=m.neckMax<=5&&max<=8&&m.body>=.90&&m.head>=.85&&!d.leak&&!m.bad.length&&!d.gl;
  summary[f]={raw,rawPass:m.pass,max,pass,body:m.body,head:m.head,error:m.error,...d};console.log(f,pass,raw,max,d)
 }
 write('stage1/gate.json',summary);
 if([0,4,8,10].some(f=>!summary[f].pass))throw Error('HOLD');
}
