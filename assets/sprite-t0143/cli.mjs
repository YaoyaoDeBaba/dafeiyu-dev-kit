#!/usr/bin/env node
import {parseArgs} from 'node:util';
import path from 'node:path';
import {ensure,json,local} from './lib/base.mjs';
import {doctor,produce,batch,normalize} from './pipeline.mjs';
import {verifyRun,compareRuns,checkSeal} from './verify.mjs';

const usage=[
  'sprite-T0143    offline video to PNG sheets',
  '  node cli.mjs doctor',
  '  node cli.mjs intent --job intent.json --out runs/review1',
  '  node cli.mjs analyze --input clip.mp4 --out runs/analysis1',
  '  node cli.mjs run --job job.json --out runs/attack1',
  '  node cli.mjs run --input clip.mp4 --mode attack --reference idle.meta.json --height 322 --name Test --out runs/test1',
  '  node cli.mjs batch --job batch.json --out runs/pair1',
  '  node cli.mjs verify --run runs/attack1 --deep',
  '  node cli.mjs repeat --run runs/attack1 --out runs/attack2',
  'Run and analyze flags may override the job. Output directories must be new and below doctor.outputRoot.',
  '  --name --mode attack|loop|once --count N --start S --end S --events 10,22 --height N',
  '  --reference FILE --reference-index N --landmarks FRAME,X,TOP,SOLE --height-from auto|features',
  '  --edge natural|hard --ground auto|off|Y --no-watermark --padding N --cell-height N --source-sha HEX --verbose'
].join('\n');
const str=['out','run','job','input','name','mode','count','start','end','events','height','reference','reference-index','height-from',
  'landmarks','edge','ground','source-sha','padding','cell-height'];
const opts=Object.fromEntries(str.map(k=>[k,{type:'string'}]));
for(const k of ['help','verbose','no-watermark','deep','analysis'])opts[k]={type:'boolean'};
const print=o=>console.log(JSON.stringify(o,null,2));
function required(v,key){ensure(typeof v==='string'&&v.trim(),'Missing --'+key,'ARGS');return v;}
function number(s){ensure(s.trim()!==''&&Number.isFinite(Number(s)),'Number expected: '+s,'ARGS');return Number(s);}
function merged(v){
  let job={};
  if(v.job){
    const base=path.dirname(path.resolve(v.job));
    job=normalize(json(v.job),base);
  }
  for(const k of ['input','name','mode','edge'])if(v[k]!=null)job[k]=v[k];
  for(const k of ['count','start','end','height','padding'])if(v[k]!=null)job[k]=number(v[k]);
  if(v['cell-height']!=null)job.cellHeight=number(v['cell-height']);
  if(v.ground!=null)job.ground=['auto','off'].includes(v.ground)?v.ground:number(v.ground);
  if(v.events!=null)job.events=v.events.split(',').map(number);
  if(v['no-watermark'])job.watermark=false;
  if(v['height-from'])job.heightFrom=v['height-from'];
  if(v['source-sha'])job.sourceSHA256=v['source-sha'];
  if(v.reference)job.reference={meta:v.reference};
  if(v['reference-index']!=null){
    ensure(job.reference,'--reference-index requires --reference');
    job.reference.index=number(v['reference-index']);
  }
  if(v.landmarks){
    ensure(!v.reference&&!v['reference-index'],'Do not combine reference with manual landmarks');
    const coords=v.landmarks.split(',').map(number);
    ensure(coords.length===4,'Expected --landmarks FRAME,X,TOP,SOLE');
    const [frame,x,top,sole]=coords;
    delete job.reference;
    job.landmarks={frame,x,top,sole};
  }
  return normalize(job);
}
export async function main(args=process.argv.slice(2)){
  const {values:v,positionals}=parseArgs({args,options:opts,strict:true,allowPositionals:true});
  const [cmd]=positionals;
  if(v.help||!cmd){console.log(usage);return;}
  ensure(positionals.length===1,'Unexpected positional argument','ARGS');
  const log=v.verbose?o=>console.error(JSON.stringify(o)):()=>{};
  const allowed={doctor:[],run:str.filter(k=>k!=='run').concat('no-watermark'),analyze:str.filter(k=>k!=='run').concat('no-watermark'),
    intent:['job','out'],batch:['out','job','analysis'],verify:['run','deep'],repeat:['run','out']};
  ensure(Object.hasOwn(allowed,cmd),'Unknown command: '+cmd,'ARGS');
  for(const k of Object.keys(v))ensure(k==='verbose'||allowed[cmd].includes(k),'--'+k+' is not valid for '+cmd,'ARGS');
  if(cmd==='doctor')return print(doctor());
  if(cmd==='verify'){
    const dir=local(required(v.run,'run')),manifest=checkSeal(dir);
    if(manifest.kind==='analysis'){
      ensure(!v.deep,'Analysis has no images to re-render','ARGS');return print({kind:'analysis',intact:true,treeSHA256:manifest.treeSHA256});
    }
    const {energy,...r}=await verifyRun(dir,{deep:v.deep});
    return print(r);
  }
  const out=required(v.out,'out');
  if(cmd==='intent'){
    const {runIntent}=await import('./intent-job.mjs');
    return print(await runIntent(required(v.job,'job'),out));
  }
  if(cmd==='repeat'){
    const dir=local(required(v.run,'run')),previous=await verifyRun(dir);
    const built=await produce(json(dir+'/job.json'),out,{log});
    const comparison=compareRuns(previous,built);
    print({reference:dir,out:built.out,comparison,sha256:built.sha256});
    if(!comparison.pass)process.exitCode=2;
    return;
  }
  if(cmd==='batch'){
    const file=path.resolve(required(v.job,'job'));
    const result=await batch(json(file),out,{base:path.dirname(file),analysis:v.analysis,log});
    print(result);if(result.passed!==result.total)process.exitCode=2;
    return;
  }
  return print(await produce(merged(v),out,{analysis:cmd==='analyze',log}));
}
try{
  const [major,minor]=process.versions.node.split('.').map(Number);
  ensure(major>22||major===22&&minor>=14,'Node 22.14 or newer is required','NODE_VERSION');
  await main();
}catch(e){
  console.error(JSON.stringify({status:'BLOCKED',code:e.code||'ERROR',message:e.message,out:e.out,stage:e.stage}));
  if(process.argv.includes('--verbose'))console.error(e.stack);
  process.exitCode=2;
}
