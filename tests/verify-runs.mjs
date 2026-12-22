import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import {loadWorkbench} from '../assets/sprite-t0143/budget/workbench.mjs';
import {propose} from '../assets/sprite-t0143/budget/propose.mjs';
import {runtimeSharp} from '../assets/sprite-t0143/budget/sharp.mjs';

const [root,old,carriers]=process.argv.slice(2);
if(!root)throw Error('node tests/verify-runs.mjs ASSET_ROOT [OLD_ASSET_ROOT CARRIER_DIR]');
const result=await loadWorkbench(root);
for(const a of result.actions){
 assert.equal(a.frames.length,a.masks.length);
 assert.equal(a.green,0);assert.equal(a.clear,a.frames.length);
 assert.deepEqual(a.checks,{deep:true,repeat:true});
 console.log(a.name,a.frames.length,a.target,a.masks[0].h,a.sha8,a.gait?.stalls??'-');
}
if(old&&carriers){
 const before=await loadWorkbench(old);
 const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
 const config=read(path.join(root,'验收配置.json'));
 const byId=a=>result.actions.find(q=>q.action===a);
 assert.equal(result.actions.length,3);
 assert.deepEqual(result.actions.map(q=>q.frames.length),[24,24,48]);
 assert.deepEqual(result.actions.map(q=>q.height),[200,200,200]);
 assert.deepEqual(result.actions.map(q=>q.masks[0].h),[200,200,200]);
 assert.deepEqual(byId('attack').marks,[12,18,25,31,38]);
 assert.equal(byId('walk').gait.stalls,0);
 assert.equal(before.actions.find(a=>a.action==='walk').gait.stalls,21);
 for(const spec of config.actions){
  const approved=path.join(old,spec.dir),base=path.join(root,spec.dir);
  const options=read(path.join(root,'核验',spec.dir,'config.json'));
  const target=read(path.join(base,'job.json'));
  const {job,report}=await propose({run:approved,action:spec.action,keep:options.keep,input:path.resolve(carriers,path.basename(target.input))},runtimeSharp());
  assert.deepEqual({...job,input:target.input},target);
  assert.deepEqual(report.source,byId(spec.action).frames);
  const map=read(path.join(base,'map.json')),previous=read(path.join(approved,'map.json'));
  for(const cell of map){
   const ref=previous.find(r=>r.source===cell.source);
   assert.equal(ref.rgba,cell.rgba);assert.equal(ref.nativeRGBA,cell.nativeRGBA);
   assert(fs.readFileSync(path.join(base,cell.file)).equals(fs.readFileSync(path.join(approved,ref.file))));
  }
 }
 console.log('verified previous runs, 3 proposals, 96 approved frames, 5 hits, 24 gait transitions');
}
