import I from '../../tools/io.cjs';
import {assemble,check,monitor,finish} from '../../T0137-B2/adapter.mjs';
import {judge,stable,ensure} from '../../T0137-A/driver.mjs';
export const D='T0137-D/Loop/',B=D+'data/',plan=I.read(B+'plan.json');
export async function start(api) {
 const job=I.read(B+'job.json'),conf=Object.fromEntries(['character','materials','take','tracking'].map(k=>[k,I.read(job[k])]));
 const t={job,conf,steps:conf.tracking.stepsPerFrame,first:57,last:75,exposures:Array.from({length:19},(_,i)=>57+i)};
 stable(I.read(B+'split.lock.json').lock);
 ensure(plan.keys.length===job.keyBudget&&conf.take.keys.at(-1).pose==='57'&&conf.take.keys.length===plan.keys.length+1&&t.steps===32&&conf.tracking.alpha===128&&conf.tracking.coreInsetPx===2,'production timebase');
 ensure(Object.keys(conf.character.donors).join()===plan.keys.join()&&t.exposures.every(f=>job.references[f]===B+I.file(f)),'reference');
 await assemble(api,t,plan);
 return t;
}
export default async function(api){
 const {ev}=api,t=await start(api),{fs,write,read}=I;
 const fast=process.argv[3]==='quick';
 const geom=await check(api,t,false);
 console.log('controls + half holds',JSON.stringify(geom));
 const marks=I.read(B+'marks.json'),zones=I.read(B+'calibration.json');
 await ev('window.marks='+JSON.stringify(marks)+';window.zones='+JSON.stringify(zones)+';true');
 const checks=[];
 for(let folder of ['render','half'])fs.mkdirSync(D+folder,{recursive:true});
 for(let f=57;f<=75;f+=.5){
    const {out,info}=await ev('('+function(f){
     const {R,seq,createTracking}=live;
     const {test,b,actual,layers}=seq.frame(f),c=R.make(800,692);R.ctx(c).drawImage(R.surface,-190,-72);
     const info={f,seam:test.boundary,problems:test.joints.filter(t=>t.seam>1)};
     if(Number.isInteger(f)&&R.img[f]){
        const ref=R.img[f],mon=createTracking(cfg.tracking,R);
        mon.sample(f,b,layers,ref,zones[f]);
        const m=R.metrics(ref,marks[f],actual),res=mon.finish(),z=res.source[0];
        Object.assign(info,{body:m.body,head:m.head,neck:m.neckMax,full:m.full,joint:m.maxJoint,
         missing:Object.entries(z.fixed).filter(([,v])=>v.lost).map(([id,v])=>[id,v.lost,v.minus.box]),bad:z.bad,failures:res.failures});
     }
     return {out:R.snap(c),info}
    }+')('+f+')');
    checks.push(info);
    if(info.missing?.length||info.bad?.length||info.seam>1||info.failures?.length)console.log('check',JSON.stringify(info).slice(0,650));
    fs.writeFileSync(D+(Number.isInteger(f)?'render/':'half/')+I.file(Math.floor(f)),Buffer.from(out,'base64'));
 }
 const identical=I.sha(D+'render/F57.png')===I.sha(D+'render/F75.png');
 write(D+'qa-preview.json',{geom,checks,identical});
 if(fast)return;
 await monitor(api,read(B+'contacts.json'));
 const judged=await judge(api,t),detail=await finish(api);
 const result={plan,mode:'production, shared author landmarks, F75 compared separately',geom,identical,...judged,...detail};
 write(D+'review.json',result);
 console.log('numeric',result.samples,result.math,result.boundary,result.straight,result.minDet,result.tracked.failureCount,result.inspection.contact);
 console.log('faults',result.faults.slice(0,3),result.tracked.failures.slice(0,4));
}
