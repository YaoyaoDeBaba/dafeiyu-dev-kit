const I=require('../../tools/io.cjs'),D='T0137-D/Loop/',B=D+'data/';
I.fs.mkdirSync(B,{recursive:true});
const ids=Array.from({length:19},(_,i)=>i+57),px=I.reference(ids),event=I.read('T0137-D/allocation.json').plan.segments.find(r=>r.keys[0]===57);
if(event.runs.at(-1).last!==75)throw Error('run');
const runs=event.runs.map(r=>({first:r.first,last:Math.min(r.last,74),rep:r.first}));
const keys=runs.map(r=>r.first),holdout=ids.filter(f=>!keys.includes(f));
const plan={keys,holdout,runs:[...runs,{first:75,last:75,rep:75}],events:event.events,phase16:{},repeats:holdout.filter(f=>f<75),novel:[],closure:{display:[57,74],at:75,pose:57,reference:75},mode:'production'};
const contacts={};
for (const f of ids){
  I.png(B+I.file(f),I.W,I.H,px[f]);
  contacts[f]=f>=58&&f<64?'A':f>=67&&f<73?'B':'-';
}
I.write(B+'plan.json',plan);I.write(B+'contacts.json',contacts);
console.log({keys,holdout,contacts});

