const {read,sha,fs,write,png,W,H,reference,held,file}=require('./io.cjs');
const verify=m=>{for(let [f,h] of Object.entries(read(m)))if(sha(f)!==h)throw Error('HASH '+f)};
function check(){verify('stage0/LOCK.json');verify('stage1/LOCK.json');verify('validation/FREEZE.json')}
if(require.main===module){
 verify('stage0/LOCK.json');verify('stage1/LOCK.json');
 if(!fs.existsSync('validation/FREEZE.json')){
  if(!process.argv.includes('--seal')||fs.existsSync('validation/F01.png'))throw Error('seal before extraction');
  const files=['stage0/LOCK.json','stage1/LOCK.json','stage1/结构复核.md','input/run_loop.mp4','src/actor.js','src/metric.js','src/inspect.js','tools/parts.mjs','tools/rig.cjs','tools/fit.cjs','tools/io.cjs','tools/poses.mjs','tools/motion.cjs','tools/gate.mjs','tools/reveal.cjs','rig/regions.json','rig/atlas.png','rig/runner.json','rig/keys.json','rig/style.json','proof/geometry.json'];
  write('validation/FREEZE.json',Object.fromEntries(files.map(p=>[p,sha(p)])))
 }
 check();console.log('Frozen',sha('validation/FREEZE.json'));
 if(process.argv.includes('--extract')){
  const frames=reference(held);for(let f of held)png('validation/'+file(f),W,H,frames[f]);
  console.log('Evaluation only',held)
 }
}
module.exports=check;
