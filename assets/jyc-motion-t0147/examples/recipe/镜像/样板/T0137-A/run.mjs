// One offline regression: construct four rigs, replay the archived gauges without running
// their file writers, then compare uncompressed output on the original film lattice.
import I from '../tools/io.cjs';
import {uri} from '../tools/board.mjs';
import verify from '../tools/reveal.cjs';
import {bind,joints,parts} from '../D2/parts.mjs';
import {visible} from '../D2/run.mjs';
import {base,ticket,loadRig,judge,ensure,stable} from './driver.mjs';
import {isDeepStrictEqual} from 'node:util';
const {fs,read,write,sha}=I;
function locked(){
 const files=['validation/first.json','validation/combined-marks.json','stage0/LOCK.json','stage1/LOCK.json','validation/FREEZE.json','src/metric.js','tools/edge.mjs','tools/io.cjs','tools/reveal.cjs',base+'run.mjs'];
 for(let dir of ['D2','D3','D4'])for(let p of fs.readdirSync(dir))if(fs.statSync(dir+'/'+p).isFile())files.push(dir+'/'+p);
 return Object.fromEntries(files.map(f=>[f,sha(f)]))
}
export default async function(api){
 const {ev,read:load}=api,job=ticket(base+'job.json'),old=locked(),prefix=process.argv[3];
 verify();
 await loadRig(api,job);
 const tests=await ev('(()=>{const {R,seq,createTracking}=live;return {materials:R.material.selfTest(),tracking:createTracking(cfg.tracking,R).selfTest(),usage:R.material.stats}})()');
 console.log('self',JSON.stringify(tests));
 ensure(tests.materials.pass&&tests.tracking.pass,'negative fixture');
 // Regression assembly receives only 3 donors. Even in this seen trial F12 reaches the verifier only.
 const time=Date.now(),current=await judge(api,job);
 console.log('batch',Date.now()-time,'ms',current.samples,current.math,current.boundary,current.faults.length,current.tracked.pass,current.tracked.failures?.slice(0,3));
 const crop=await ev('live.review(live,analysisResult)');
 if(crop)fs.writeFileSync(base+'复核.png',Buffer.from(crop,'base64'));
 if(prefix==='quick')return;
 const before=read('D3/读数.json'),frozen=read('D4/读数.json'),d2=read('D2/F11-14.json');
 const marks=read(job.job.marks),calibration=read(job.job.calibration);
 old[job.job.calibration]=sha(job.job.calibration);
 await ev('window.def='+JSON.stringify({bind,joints,parts})+';window.visible='+JSON.stringify(visible)+';window.marks='+JSON.stringify(marks)+';window.urls={};window.old={};true');
 for(const [f,file]of Object.entries(job.job.references)){
   old[file]=sha(file);
   await ev('urls['+f+']='+JSON.stringify(uri(file))+';true')
 }
 const d2anim=load('D2/motion.mjs').split(' let scores={}')[0].replace('async function verifyMotion(keys,visible,urls,marks)','async function animation(R,visible,urls)')+' return {frame,refs}\n}';
 for(const id of ['D2','D3','D4']){
   const code=id==='D2'?load('D2/player.js')+'\n'+d2anim:[id+'/matte.js',id+'/rig.js',id+'/animation.js'].map(load).join('\n');
   await ev('(async()=>{\n'+code+'\nconst R=await setup(structuredClone(def),urls[13]);const draw=R.draw;R.draw=(b,opt)=>{R.shown=opt?.layers;return draw(b,opt)};old.'+id+'={R,seq:await animation(R,visible,urls)};return true})()')
 }
 // Blind to the expected failure counts: feed D3 through the new tracking masks.
 const failedControl=await ev('('+function(labels){
    return Object.keys(labels).map(key=>{
      const f=Number(key),{R,seq}=old.D3,m=live.createTracking(cfg.tracking,R);
      const {b}=seq.frame(f);m.sample(f,b,R.shown,refBank[f],labels[key]);
      const v=m.finish(),frame=v.source[0];
      return {f,rejected:!v.pass,areas:Object.values(frame.fixed).map(o=>o.lost),missed:frame.bad.length,heel:frame.moving.heel.maxLost,lining:frame.moving.lining.maxLost}
    })
 }+')('+JSON.stringify(calibration)+')');
 const oldLost=failedControl.flatMap(c=>c.areas).reduce((x,y)=>x+y,0),probeFailures=failedControl.reduce((n,r)=>n+r.missed,0);
 console.log('A on D3',oldLost,probeFailures,failedControl.every(r=>r.rejected));
 ensure(oldLost===frozen.localTotals.D3.lost&&probeFailures===frozen.localTotals.D3.failedProbes&&failedControl.every(r=>r.rejected),'negative control lost');
 const d3=await ev('(()=>{'+load('D3/audit.js')+'\nreturn audit(old.D2,old.D3,marks)})()');
 ensure(Buffer.from(await ev('old.D2.R.snap(proof.old13)'),'base64').equals(fs.readFileSync('D2/F13-assembled.png')),'D2 F13 bytes');
 const staticChecks={},differences=[];
 for(let key of ['regression','sameStill','face','undercoat','totals','motion','frames'])if(!isDeepStrictEqual(d3[key],before[key]))differences.push('D3/'+key);
 const sampleD2=await ev('('+function(){
   const {R,seq}=old.D2;
   return Array.from({length:97},(_,i)=>{
    const {test:t}=seq.frame(11+i/32);
    return [t.math,t.boundary,t.straight,t.det]
   })
 }+')()');
 const d2ok=sampleD2.every(([math,bound,straight,det],i)=>{
   const t=d2.motion[i];return t.math===math&&t.boundary===bound&&straight===t.straight&&det===t.minDet
 });
 if(!d2ok)differences.push('D2/subframes');
 for(let f of job.exposures){
   const d=d3.frames[f].D2;
   if(d.body!==d2.scores[f].body||d.head!==d2.scores[f].head||!d.pass)differences.push('D2/'+f)
 }
 console.log('D2, D3',d2ok,differences);
 const parity=await ev('('+function(){
    const v=old.D4,{R,seq}=live;
    let changed=[],identical=0,total=0,peak=0;
    for(let i=0;i<=96;i++){
       let f=11+i/32;
       v.seq.frame(f);seq.frame(f);
       const pixels=r=>new Uint32Array(r.ctx(r.surface).getImageData(0,0,r.W||1112,r.H||834).data.buffer);
       const a=pixels(v.R),b=pixels(R);
       let n=0;for(let j=0;j<a.length;j++)if(a[j]!==b[j])n++;
       if(!n)identical++;else changed.push([f,n]);
       total+=n;peak=Math.max(peak,n)
    }
    return {identical,total,peak,changed}
 }+')()');
 console.log('D4 raster',parity.identical,parity.total,parity.changed.slice(0,6));
 // Adapter only for the frozen D4 test procedure and its exact ROI / material labels.
 await ev('(()=>{let {R,seq}=live;let {board,label,panel}=old.D4.R;window.candidate={R:{...R,board,label,panel,face:()=>R.face('+JSON.stringify(job.job.face)+')},seq:{...seq,refs:refBank,thighOpen:R.plates["11"].thigh}};return true})()');
 const replay=async name=>ev('(()=>{'+load('D4/coverage.js')+'\n'+load('D4/audit.js')+'\nreturn audit(old.D3,'+name+',marks)})()');
 for(const [id,name] of [['D4','old.D4'],['A','candidate']]){
    const r=await replay(name);
    let bad=[];
    for(let k of ['regression','sameStill','face','undercoat','totals','motion','localTotals','negativeControl','legGate','allLegCores','frames'])if(!isDeepStrictEqual(r[k],frozen[k]))bad.push(k);
    const shot=Buffer.from(await ev('old.D4.R.snap(proof.F13)'),'base64');
    const match=shot.equals(fs.readFileSync('D4/F13.png'));
    if(!match)bad.push('F13.png');
    if(bad.length)differences.push(id+'/'+bad.join('+'));
    staticChecks[id]={different:bad,byteMatch:match,leg:r.localTotals.D4,probeControl:r.negativeControl,face:r.face,undercoat:r.undercoat,motion:r.motion,summary:r.totals.D4};
    console.log(id,JSON.stringify(staticChecks[id]));
    if(id==='A')fs.writeFileSync(base+'F13.png',shot)
 }
 // A retimed reuse test. No new film is opened and no labelled frame is promoted.
 const reuse=await ev('('+function(){
   const {R,seq,animator}=live;
   const timeline=structuredClone(cfg.take);
   for(const key of timeline.keys)key.at=3*key.at+41;
   const variant=animator(R,timeline);
   let matched=0;
   for(const f of [11,11.5,12,12.5,13,13.5,14]){
     seq.frame(f);const orig=R.snap(R.surface);
     variant.frame(f*3+41);matched+=+(R.snap(R.surface)===orig)
   }
   const add=structuredClone(timeline);
   add.keys.push({...add.keys.at(-1),at:add.keys.at(-1).at+3});
   add.keys.at(-2).next={hold:true};
   const seq2=animator(R,add);seq2.frame(add.keys.at(-1).at-1);const held=R.snap(R.surface);
   seq2.frame(add.keys.at(-1).at);const steady=R.snap(R.surface)===held;
   const rejected=[];
   for(const test of [a=>a.keys[1].at=a.keys[0].at,a=>a.keys[0].views={head:'unknown'},a=>a.keys[0].order=['head']]){
     const a=structuredClone(timeline);test(a);
     try{animator(R,a)}catch(e){rejected.push(e.message)}
   }
   return {matched,steady,rejected}
 }+')()');
 console.log('reuse',reuse);
 const complete=parity.identical===97&&differences.length===0&&reuse.matched===7&&reuse.steady&&reuse.rejected.length===3&&current.pass;
 stable(job.lock);stable(old);verify();
 const report={scope:'T0137-A / seen regression F11–14',complete,controls:job.cost,tests,failedControl,reuse,parity,differences,
   curveTests:{D2:{match:d2ok,samples:sampleD2.length,metrics:d3.totals.D2},D3:{match:!differences.some(k=>k.startsWith('D3/')),metrics:d3.totals.D3},...staticChecks},
   audit:current,manualReviewRequired:true,inputs:{...old,...job.lock}};
 write(base+'report.json',report);
 ensure(complete,'inspect report before leaving phase A')
}
