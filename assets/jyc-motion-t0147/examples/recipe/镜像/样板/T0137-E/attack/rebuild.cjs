// Run from this folder on the project workstation. No game or server entry point.
const {fs,sha,json}=require('./source.cjs'),path=require('node:path'),cp=require('node:child_process');
const action=process.argv[2]||'all';
if(!['all','media','viewer','verify'].includes(action))throw Error('all | media | viewer | verify');
const run=(script,...args)=>{console.log('>',script,...args);cp.execFileSync(process.execPath,[script,...args],{cwd:__dirname,windowsHide:true,stdio:'inherit'})};
const browser=(script,...args)=>run('../../tools/edge.mjs','../T0137-E/attack/'+script,...args);
const start=Date.now();
if(action==='all'){
 for(const f of ['source','guides','pose','build','register'])run(f+'.cjs');
}
if(['all','viewer'].includes(action)){
 run('pack.cjs');
 browser('capture');browser('test');run('score.cjs');
}
if(action==='all'||action==='media'){
 if(sha('index.html')!==json('proof/geometry.json').hash)throw Error('Run viewer on the new HTML first');
 run('encode.cjs','--ref');
 for(const mode of ['--half=1','--half=2','--boards'])browser('media',mode);
 run('encode.cjs')
}
if(action!=='viewer')run('verify.cjs');
console.log(action,((Date.now()-start)/1000).toFixed(1)+' s');

