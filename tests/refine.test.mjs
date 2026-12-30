import test from 'node:test';
import assert from 'node:assert/strict';
import {validateRefine,checkWindow,recover} from '../assets/sprite-t0143/refine.mjs';
import {delta} from '../assets/sprite-t0143/refine-audit.mjs';
import {normalize} from '../assets/sprite-t0143/pipeline.mjs';

const frame=(rgba=[0,0,0,0])=>({width:72,height:72,index:12,rgba:Buffer.alloc(72*72*4,Buffer.from(rgba))});
const off=(x,y)=>4*(y*72+x);
function setup(){
  const raw=frame([110,171,94,255]),matte={plate:Buffer.from(raw.rgba)},key=frame(),clean={...frame(),report:{post:0}};
  const state={marks:[],line:65};
  return {raw,matte,key,clean,state,apply:v=>recover(raw,key,clean,matte,state,validateRefine(v))};
}
test('T0221 opt-in only, reject malformed and out-of-window regions',()=>{
  const args={input:'sample.mp4'},job=normalize(args);
  assert(!Object.hasOwn(job,'refine'));
  assert.deepEqual([job.edge,job.ground,job.watermark],['natural','auto',true]);
  for(const refine of [null,{},true,{reuse:'old'},{diff:[1,1]},{diff:[-1]},{diff:[]},{diff:[1],other:1},
    {diff:[1],reuse:12},{silver:[{box:[0,0,2,2],strength:0}]},{material:[{box:[0,0,1,1],color:[1,2,256]}]},
    {sole:[{box:[0,0,1,-2]}]},{silver:[{box:[0,0,1,1],from:1}]},{sole:[{box:[0,0,1,1],endBox:[2,2,2,2]}]}])
    assert.throws(()=>normalize({...args,refine}),{code:'REFINE'});
  for(const refine of [{diff:[13]},{sole:[{box:[71,0,2,2]}]},{silver:[{box:[0,0,2,2],from:0,to:12}]}])
    assert.throws(()=>checkWindow(validateRefine(refine),[frame()]),{code:'REFINE'});
});
test('T0221 silver restores mixed strands without filling clean screen, marks or adjacent boxes',()=>{
  const {raw,clean,apply,state}=setup(),j=off(30,31),sample=[165,184,162,255];
  raw.rgba.set(sample,j);raw.rgba.set(sample,off(5,5));
  const zone={box:[20,20,28,28],strength:.8},one=apply({silver:[zone]});
  assert(one.rgba[j+3]>50&&one.rgba[j+3]<255);
  assert.equal(one.report.refine.pixels,1);
  assert.equal(clean.rgba[j+3],0);
  assert.deepEqual(apply({silver:[zone,zone]}).rgba,one.rgba);
  state.marks.push({x:28,y:29,w:4,h:4,accepted:true});
  assert.deepEqual(apply({silver:[zone]}).rgba,clean.rgba);
});
test('T0221 material moves with the interpolated source box and stays distinct from green',()=>{
  const {raw,apply,clean}=setup();
  for(const x of [10,30,50])raw.rgba.set([55,89,98,255],off(x,30));
  const z={box:[0,20,20,20],endBox:[40,20,20,20],from:10,to:14,color:[55,89,98]};
  const v=apply({material:[z]});
  assert.equal(v.report.refine.pixels,1);
  assert.equal(v.rgba[off(30,30)+3],255);
  assert.equal(v.report.leak,0);
  assert.equal(apply({material:[{...z,from:13}]}),clean);
  assert.deepEqual(apply({material:[{...z,color:[204,110,20]}]}).rgba,clean.rgba);
});
test('T0221 dark sole needs support and a keyed pixel. A detached shadow stays removed',()=>{
  const {raw,key,clean,apply,state}=setup();
  for(const y of [61,62,63,68,69]){
    const j=off(37,y),ink=[41,39,34,251];
    raw.rgba.set(ink,j);key.rgba.set(ink,j);
    if(y===61||y===68){clean.rgba.set(ink,j);clean.report.post+=251}
  }
  const zones={sole:[{box:[24,54,28,18]}]};
  const v=apply(zones);
  assert.equal(v.rgba[off(37,62)+3],251);
  assert.equal(v.rgba[off(37,69)+3],0);
  assert.equal(v.report.post-clean.report.post,v.report.refine.added);
  state.line=null;
  assert.deepEqual(apply(zones).rgba,clean.rgba);
});
test('T0221 audit only leaves original data alone and preserves exact signed deltas',()=>{
  const {key,clean,apply}=setup();
  key.rgba[3]=115;clean.rgba[3]=4;clean.rgba[7]=28;
  assert.equal(apply({diff:[12]}),clean);
  const fixed=frame();fixed.rgba[3]=75;fixed.rgba[7]=28;
  const {img,stats}=delta(key,clean,fixed);
  assert.deepEqual([...img.rgba.subarray(0,8)],[111,0,71,255,0,28,0,255]);
  assert.deepEqual([stats.lowAfterCleanup,stats.lowAfterRecovery],[1,0]);
});
