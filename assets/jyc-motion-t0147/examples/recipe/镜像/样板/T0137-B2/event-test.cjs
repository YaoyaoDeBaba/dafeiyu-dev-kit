'use strict';
// Read only the two seen 19-exposure strips. Run: node T0137-B2/event-test.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {load}=require('../tools/pixels.cjs'),{select}=require('./events.cjs');
function read(first){
  return Array.from({length:19},(_,i)=>{
    const f=first+i,name='F'+String(f).padStart(2,'0')+'.png';
    assert.ok(f>=0&&f<=37);
    const p=(first?['T0137-B']:['stage0','validation']).map(d=>path.join(__dirname,'..',d,name)).find(file=>fs.existsSync(file));
    return {f,rgba:load(p)}
  })
}
function verify(first,spans,contacts){
  let frames=read(first),r=select(frames);
  const event=(f,k)=>r.events[f-first].reasons.includes(k);
  const goal=frames.map(p=>p.f);
  assert.equal(r.keys.length,10);
  assert.equal(r.keys[0],first);assert.equal(r.keys.at(-1),first+18);
  assert.deepEqual(r.runs.flatMap(({first,last})=>Array.from({length:last-first+1},(_,i)=>first+i)),goal);
  assert.deepEqual([...r.keys,...r.holdout].sort((a,b)=>a-b),goal);
  assert.deepEqual([...r.novel,...r.repeats].sort((a,b)=>a-b),r.holdout);
  assert.deepEqual(r.runs.filter(n=>n.first!==n.last),spans.map(f=>({first:f,last:f+1,rep:f})));
  assert.deepEqual(r.repeats,spans.map(f=>f+1));
  for(let f of spans){assert.ok(event(f,'held-from')&&event(f+1,'held-to')&&r.keys.includes(f))}
  assert.deepEqual(r.events.filter(t=>t.contact).map(t=>t.f),contacts.flatMap(([lo,hi])=>goal.filter(k=>k>=lo&&k<=hi)));
  for(let [lo,hi]of contacts){assert.ok(event(lo,'touchdown'));assert.ok(event(hi+1,'liftoff'))}
  if(first){
    assert.ok(event(33,'before-switch')&&event(34,'support-switch'));
    for(let f of [24,31,36])assert.ok(event(f,'crossing'));
    assert.ok(event(22,'hand-turn')&&event(34,'hand-turn'));
  }
  for(const p of r.events)assert.deepEqual(Object.keys(p),['f','contact','reasons']);
  assert.deepEqual(r,select(frames.map(p=>({...p}))));
  const manual=spans.map(f=>({f:f+1,reason:'donor'}));
  const v=select(frames,{manual,budget:8});
  assert.deepEqual(v.repeats,spans);assert.equal(v.keys.length,8);
  for(let {f}of manual)assert.ok(v.keys.includes(f));
  const end=select(frames.slice(0,spans[0]-first+2));assert.equal(end.runs.at(-1).rep,spans[0]+1);
  assert.throws(()=>select(frames,{budget:4}),/exceed budget/);
  assert.throws(()=>select(frames,{manual:[...manual,{f:spans[0],reason:'manual'}]}),/conflicting/);
  assert.throws(()=>select([frames[0],frames[2]]),/consecutive/);
  assert.throws(()=>select([frames[0],{f:first+1,rgba:Buffer.alloc(4)}]),/RGBA/);
  console.log(JSON.stringify({first,keys:r.keys,novel:r.novel,repeats:r.repeats,contacts}));
}
verify(0,[2,10,14],[[2,7],[10,16]]);
verify(19,[22,26,34],[[20,25],[28,36]]);
console.log('events: seen fixtures OK; no new film read');

