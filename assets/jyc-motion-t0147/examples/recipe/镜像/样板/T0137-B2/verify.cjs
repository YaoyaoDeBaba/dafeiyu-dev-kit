// Check the locked method and the old regression without reading or decoding any new stride.
const assert=require('node:assert/strict'),I=require('../tools/io.cjs');
const D='T0137-B2/',B='T0137-B/',read=I.read;
const check=lock=>{for(const [p,h]of Object.entries(lock))assert.equal(I.sha(p),h,p)};
const proof=read(D+'compare.json'),trial=read(D+'protocol.json');
check(proof.sha256);check(read(B+'production.lock.json').lock);check(read(B+'first.result.json').evidence);
assert.equal(I.sha(B+'first.result.json').slice(0,8),'0c5b136d');
assert.equal(I.sha('T0137-A/report.json').slice(0,8),'c3bfeddc');
assert.deepEqual([trial.start,trial.end,trial.options.budget],[38,56,10]);
if(I.fs.existsSync(D+'next.lock.json'))check(read(D+'next.lock.json').lock);
for(const kind of ['same','event']){
 const path=D+kind+'/',r=read(path+'result.json'),p=read(path+'plan.json');
 check(read(path+'split.lock.json').lock);check(r.evidence);
 assert.equal(r.mode,'seen-regression');assert.equal(r.samples,577);assert.equal(r.inspection.samples,73);
 assert.deepEqual(r.plan,p);assert.equal(r.summary.tween.n,6);assert.equal(r.summary.repeat.n,3);
 assert.equal(r.inspection.contact.pass,true);assert.equal(r.inspection.contact.maxDelta,0);
 assert.equal(r.inspection.contact.flicker.length,0);
 assert.ok(r.boundary<=1&&r.math<=.1&&r.straight<1e-6&&r.minDet>0);
 assert.deepEqual(r.pre.holds,[[22,23,0],[26,27,0],[34,35,0]]);
 assert.equal(r.summary.all.unique,proof[kind].all.unique);
 assert.deepEqual(r.rows.map(z=>z.joint),proof[kind].errors.map(z=>z.joint));
 assert.equal(r.automatic,false,'red regression must not be promoted');
 assert.equal(r.summary.tween.through,0,'check manual evidence before reporting a change');
}
assert.deepEqual(proof.same.keys,proof.original.keys);
assert.ok(proof.same.errors.find(v=>v.f===34).joint<=1);
assert.ok(proof.event.keys.includes(24));assert.equal(proof.event.errors.find(v=>v.f===24).bootA,0);
assert.ok(proof.event.all.unique<proof.original.all.unique);
assert.equal(read(D+'event/donor-check.json').pass,false);
console.log('Method integrity OK. Seen regression is still RED. No film decoded.');

