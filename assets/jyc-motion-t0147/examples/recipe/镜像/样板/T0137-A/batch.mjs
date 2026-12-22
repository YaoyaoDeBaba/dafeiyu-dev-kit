// Study-specific film calibration remains in src/metric.js. Uses new, exclusive output names.
import I from '../tools/io.cjs';
import {ticket,base,loadRig,judge,ensure,stable,save} from './driver.mjs';
import {isDeepStrictEqual} from 'node:util';
export default async function(api){
 const [, , ,action='check',jobFile=base+'job.json',tag='']=process.argv;
 const t=ticket(jobFile);
 ensure(['check','seal','measure'].includes(action),'check | seal | measure');
 ensure(action==='check'||/^[a-zA-Z0-9_-]+$/.test(tag),'unique output identifier required');
 const name=base+tag;
 // Hash the examiner's labels and source film without decoding them for the animator.
 const evidence=action==='check'?{}:Object.fromEntries([t.job.marks,t.job.calibration,...t.exposures.map(f=>t.job.references[f])].map(f=>[f,I.sha(f)]));
 const frozen={production:t.lock,examination:evidence};
 if(action==='measure'){
   ensure(isDeepStrictEqual(I.read(name+'.lock.json'),frozen),'different inputs from sealed run');
   ensure(!I.fs.existsSync(name+'.result.json'),'report is immutable');
 }
 await loadRig(api,t);
 const pre=await api.ev('(()=>{const {R,seq}=live;for(let f of seq.controls){let t=seq.frame(f).test;if(!(t.math<=.1&&t.boundary<=1&&t.straight<1e-6&&t.det>0))throw Error("invalid assembly at F"+f)}return {parts:R.pieces.length,keys:seq.controls,images:Object.keys(sources)}})()');
 console.log(pre,t.cost);stable(t.lock);
 ensure(t.cost.within,'control/manual budget exceeded');
 if(action==='check')return;
 if(action==='seal'){stable(evidence);save(name+'.lock.json',frozen);return}
 const r=await judge(api,t);
 stable(t.lock);
 stable(evidence);
 save(name+'.result.json',{mode:t.job.mode,lock:I.sha(name+'.lock.json'),evidence,cost:t.cost,manualReviewRequired:true,withheld:r.rows.filter(row=>t.job.holdout.includes(row.f)),...r});
 const crop=await api.ev('live.review(live,analysisResult)');
 if(crop)I.fs.writeFileSync(name+'.review.png',Buffer.from(crop,'base64'),{flag:'wx'});
 console.log('first read',r.samples,r.faults.length,r.worst);
 ensure(t.cost.within&&r.pass,'review automatic failures before continuing');
}
