// Shared loader for the independent batch and the D4 parity fixture.
import I from '../tools/io.cjs';
import {uri} from '../tools/board.mjs';
import path from 'node:path';
export const base='T0137-A/';
const {read,fs,sha}=I;
export function ensure(ok,reason){if(!ok)throw Error(reason)}
const modules=['matte.js','rig.js','animation.js','tracking.js','review.js','evaluate.js'];
export function ticket(file){
 const job=read(file);
 const conf=Object.fromEntries(['character','take','materials','tracking'].map(k=>[k,read(job[k])]));
 const {take,character,tracking}=conf,stamps=take.keys.map(t=>t.at),first=stamps[0],last=stamps.at(-1);
 ensure(first<last&&stamps.every((v,i)=>Number.isInteger(v)&&(!i||v>stamps[i-1])),'monotonic integer controls');
 ensure(character.size.join()==='1112,834','previously calibrated 1112 x 834 film gate required for scoring');
 const steps=tracking.stepsPerFrame;
 ensure(Number.isInteger(steps)&&steps>0&&steps<=128,'invalid subframe subdivision');
 const exposures=Array.from({length:last-first+1},(_,n)=>first+n);
 const intermediate=exposures.filter(n=>!stamps.includes(n));
 ensure(['seen-regression','holdout'].includes(job.mode),'declare validation mode');
 ensure(Array.isArray(job.holdout)&&Array.isArray(job.manualInbetweens),'declare holdout and manual assists');
 ensure(job.manualInbetweens.every(k=>intermediate.includes(k)),'unknown manual assists');
 const withheld=new Set(job.holdout);
 ensure(job.mode==='seen-regression'?withheld.size===0:withheld.size>0,'declare independent split only for holdout jobs');
 ensure(withheld.size===job.holdout.length&&new Set(job.manualInbetweens).size===job.manualInbetweens.length,'duplicate exposure');
 ensure(exposures.every(f=>typeof job.references[f]==='string'&&job.references[f]),'missing frame path');
 ensure(job.mode!=='holdout'||intermediate.every(f=>withheld.has(f)||job.manualInbetweens.includes(f)),'unclassified intermediate');
 ensure(job.holdout.every(k=>intermediate.includes(k)&&!job.manualInbetweens.includes(k)),'holdout reused as control or manual assist');
 const assist=new Set(job.manualInbetweens).size;
 const cost={keys:stamps.length,intermediate:intermediate.length,assist,share:assist/Math.max(1,intermediate.length)};
 ensure(Number.isInteger(job.keyBudget)&&job.keyBudget>=2&&job.keyBudget<=10&&Number.isFinite(job.maxManualShare)&&job.maxManualShare>=0&&job.maxManualShare<=.2,'budget exceeds trial rules');
 ensure(steps===32&&tracking.alpha===128&&tracking.coreInsetPx===2&&tracking.socketTolerancePx<=.1,'incompatible regression thresholds');
 cost.within=cost.keys<=job.keyBudget&&cost.share<=job.maxManualShare;
 const donors=Object.values(character.donors).map(d=>d.file);
 for(const f of job.holdout)ensure(!donors.some(s=>path.resolve(s)===path.resolve(job.references[f])),'holdout in plate set '+f);
 const inputs=[file,job.character,job.take,job.materials,job.tracking,...donors,'src/metric.js',...modules.map(m=>base+m),base+'driver.mjs',base+'batch.mjs'];
 const lock=Object.fromEntries([...new Set(inputs)].map(f=>[f,sha(f)]));
 return {job,conf,lock,first,last,steps,cost,exposures}
}
export async function loadRig({ev,read:load},t){
 const {job,conf}=t;
 const src=modules.map(m=>load(base+m)).join('\n');
 await ev(load('src/metric.js')+'\nwindow.sources={};window.cfg='+JSON.stringify(conf)+';true');
 // No validation image can reach the cutter via this API. Decode only the listed plates.
 for(const [id,d] of Object.entries(conf.character.donors)){
    await ev('sources['+JSON.stringify(id)+']='+JSON.stringify(uri(d.file))+';true')
 }
 await ev('(async()=>{'+src+'\nconst R=await buildRig(cfg.character,cfg.materials,sources);const seq=animator(R,cfg.take);'+
   'window.live={R,seq,animator,buildRig,createTracking,evaluateTake,review};return true})()')
}
export async function judge({ev},t){
 const {job,conf}=t;
 if(job.mode==='holdout'){
   for(let f of job.holdout)ensure(!Object.values(conf.character.donors).some(d=>sha(d.file)===sha(job.references[f])),'identical source in donor and withheld '+f)
 }
 const marks=read(job.marks),audit={},labels=read(job.calibration);
 const {joints}=(await import('../src/metric.js')).default;
 const valid=([x,y]=[])=>Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<1112&&y>=0&&y<834;
 await ev('window.refBank={};true');
 for(let f of t.exposures){
    ensure(marks[f]&&job.references[f],'unlabelled F'+f);
    const a=labels[f],{points,occluded}=marks[f];
    ensure(Array.isArray(occluded)&&valid(points?.chin)&&joints.every(n=>occluded.includes(n)||(valid(points[n])&&conf.character.landmarks[n])),'incomplete visible points F'+f);
    ensure(a&&Object.keys(a.boxes||{}).length&&a.solid?.length&&Array.isArray(a.open),'missing source zones or probes F'+f);
    audit[f]=marks[f];
    await ev('(async()=>{const R=live.R,c=R.make(); R.ctx(c).drawImage(await newImage(),0,0);refBank['+f+']=c; return true;async function newImage(){const a=new Image();a.src='+JSON.stringify(uri(job.references[f]))+';await a.decode();if(a.width!==R.W||a.height!==R.H)throw Error("reference dimensions");return a}})()')
 }
 return ev('window.analysisResult=live.evaluateTake(live,cfg.tracking,refBank,'+JSON.stringify(audit)+','+JSON.stringify(labels)+')')
}
export function stable(lock){for(const [f,h]of Object.entries(lock))ensure(sha(f)===h,'changed after lock '+f)}
export function save(path,data){fs.writeFileSync(path,JSON.stringify(data,null,2)+'\n',{flag:'wx'})}

