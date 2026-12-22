// No film data from future steps is loaded by the default command.
const I=require('../tools/io.cjs'),D='T0137-B2/',B='T0137-B/',A='T0137-A/';
const {fs,sha,write,read}=I;
const seal=(file,d)=>fs.writeFileSync(file,JSON.stringify(d,null,2)+'\n',{flag:'wx'});
const digest=names=>Object.fromEntries(names.map(f=>[f,sha(f)]));
function check(obj){for(const [p,h] of Object.entries(obj))if(sha(p)!==h)throw Error('changed '+p)}
function ensure(ok,msg){if(!ok)throw Error(msg)}
function split(folder,plan,inputs,src={}){
 const path=D+folder+'/',seen=['same','event'].includes(folder);
 fs.mkdirSync(path,{recursive:true});
 (seen?write:seal)(path+'plan.json',plan);
 (seen?write:seal)(path+'split.lock.json',{at:new Date().toISOString(),lock:{...inputs,...src,...digest([path+'plan.json'])}});
}
function regression(){
 const {select}=require('./events.cjs');
 const frames=Array.from({length:19},(_,i)=>({f:19+i,rgba:I.load(B+I.file(19+i))}));
 const options={budget:10},b=read(B+'register.json');
 const selected=select(frames,options);
 const same={keys:b.keys,holdout:b.holdout,events:selected.events,runs:selected.runs.map(h=>({...h,rep:b.keys.find(k=>h.first<=k&&k<=h.last)??h.rep}))};
 for(let [folder,plan] of [['same',same],['event',selected]]){
   split(folder,plan,digest([D+'rules.json',D+'events.cjs',B+'register.json']));
   // Labels independently read from the original run (see B contact review).
   write(D+folder+'/contacts.json',Object.fromEntries(frames.map(({f})=>[f,(f>=20&&f<=25||f>=34)?'B':f>=28?'A':'-'])));
   console.log(folder,plan.keys,plan.holdout,plan.runs.filter(g=>g.last>g.first))
 }
}
function register(){
 const plan=read(D+'protocol.json'),paths=[D+'protocol.json',D+'rules.json','tools/edge.mjs','tools/io.cjs','tools/board.mjs','tools/pixels.cjs','src/metric.js',B+'calibrate.cjs'];
 for(let folder of [D,A])for(const f of fs.readdirSync(folder))if(/\.(cjs|mjs|js)$/.test(f))paths.push(folder+f);
 paths.push('validation/combined-marks.json',A+'tracking.json',A+'character.json',A+'materials.json',A+'job.json');
 const previous=read(B+'registered.json')['input/run_loop.mp4'];
 ensure(previous&&plan.start>37&&plan.end<=95&&plan.end-plan.start===18,'new 19-frame window required');
 seal(D+'next.lock.json',{at:new Date().toISOString(),film:previous,lock:digest(paths)});
}
function next(){
 const lock=read(D+'next.lock.json'),p=read(D+'protocol.json');check(lock.lock);
 ensure(!fs.existsSync(D+'next'),'do not reselect');
 ensure(sha('input/run_loop.mp4')===lock.film,'different film');
 const {select}=require('./events.cjs');
 const all=Array.from({length:p.end-p.start+1},(_,i)=>i+p.start);
 const buffer=I.reference(all),schedule=select(all.map(f=>({f,rgba:buffer[f]})),p.options);
 ensure(schedule.keys.length<=p.options.budget&&schedule.keys[0]===p.start&&schedule.keys.at(-1)===p.end,'split not feasible');
 // Whitelist: never export intermediate positions, feature maps, error curves or images.
 const plan={keys:schedule.keys,phase16:schedule.phase16,holdout:schedule.holdout,runs:schedule.runs.map(({first,last,rep})=>({first,last,rep})),events:schedule.events.map(({f,contact,reasons})=>({f,contact,reasons}))};
 ensure(schedule.novel.length>=1&&schedule.keys.length>=8,'not a sparse motion test, stop');
 const dest=D+'next/';fs.mkdirSync(dest);
 // Register the split before writing any visible image.
 seal(dest+'allocation.json',{at:new Date().toISOString(),keys:plan.keys,holdout:plan.holdout,replays:schedule.repeats,moving:schedule.novel});
 for(let f of plan.keys)I.png(dest+I.file(f),I.W,I.H,buffer[f]);
 const donors=plan.keys.map(f=>dest+I.file(f));
 split('next',plan,lock.lock,digest([...donors,D+'next.lock.json',dest+'allocation.json']));
 seal(dest+'author.json',Object.fromEntries(plan.keys.map(f=>[f,{points:{},flapFront:null,occluded:[],cuts:{}}])));
 console.log('timing known; no withheld plate exported',plan)
}
function reveal(){
 const root=D+'next/',prod=read(root+'production.lock.json'),plan=read(root+'plan.json');
 check(prod.lock);check(read(D+'next.lock.json').lock);
 ensure(sha('input/run_loop.mp4')===read(D+'next.lock.json').film,'different film');
 seal(root+'revealed.json',{at:new Date().toISOString(),freeze:sha(root+'production.lock.json')});
 const plates=I.reference(plan.holdout);
 for(let f of plan.holdout)I.png(root+I.file(f),I.W,I.H,plates[f]);
 seal(root+'source.lock.json',{lock:digest([...plan.holdout.map(f=>root+I.file(f)),root+'production.lock.json',root+'revealed.json'])});
}
function close(){
 const root=D+'next/',s=read(root+'source.lock.json'),p=read(root+'production.lock.json');
 check(s.lock);check(p.lock);
 const marks=read(root+'marks.json'),calibrate=require('./calibrate.cjs');
 const keys=read(root+'key-labels.json');
 for(const [f,z] of Object.entries(keys))ensure(require('node:util').isDeepStrictEqual(marks[f],z),'control label changed '+f);
 const job=read(root+'job.json'),a=read(root+'contacts.json');
 ensure(Object.keys(job.references).every(k=>marks[k]?.points&&['A','B','-','AB'].includes(a[k])),'incomplete labels');
 const need='chin eye ear shoulderA elbowA wristA fist buckle grip hipA kneeA ankleA toe hipB kneeB ankleB toeB tail tab'.split(' ');
 ensure(Object.keys(marks).length===Object.keys(job.references).length,'unknown frame label');
 for(const [f,z]of Object.entries(marks)){
    ensure(Array.isArray(z.occluded)&&!z.occluded.includes('chin'),'occlusions '+f);
    for(const k of [...need,'shoulderB','elbowB','wristB'])if(need.includes(k)||!z.occluded.includes(k)){
       const point=z.points[k];
       ensure(Array.isArray(point)&&point.length===2&&point.every((c,i)=>Number.isInteger(c)&&c>=0&&c<(i?834:1112)),'check '+k+' at '+f)
    }
 }
 const sides=Object.values(a);
 ensure(['A','B'].every(n=>sides.some(t=>t.includes(n))),'no complete left/right contact pair, stop');
 seal(root+'calibration.json',calibrate(marks,root));
 seal(root+'examination.lock.json',{at:new Date().toISOString(),lock:{...s.lock,...digest(['marks.json','contacts.json','calibration.json','source.lock.json'].map(f=>root+f))}})
}
const fn={regression,register,next,reveal,close}[process.argv[2]||'regression'];
if(!fn)throw Error('unknown mode');fn();
