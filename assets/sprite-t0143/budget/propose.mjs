import path from 'node:path';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {suggest} from './budget.mjs';
import {runtimeSharp} from './sharp.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const ensure=(condition,why)=>{if(!condition)throw new Error(why)};
const readJson=b=>JSON.parse(b.toString('utf8').replace(/^\uFEFF/,''));

export async function loadRun(dir,action,sharp){
  // Only use the run's verified JSON and grid cells. Do not execute any
  // pathname from an action, or evaluate preset text as JavaScript.
  const root=fs.realpathSync(dir);
  const raw=file=>{
    ensure(typeof file==='string'&&file.length&&file.split(/[\\/]/).every(x=>x&&x!=='.'&&x!=='..'&&!x.includes(':')),'RUN_PATH');
    const f=fs.realpathSync(path.join(root,file));
    ensure(f.startsWith(root+path.sep)&&fs.statSync(f).isFile(),'RUN_PATH');
    return fs.readFileSync(f);
  };
  const manifest=readJson(raw('manifest.json'));
  ensure(sha(JSON.stringify(manifest.files))===manifest.treeSHA256,'MANIFEST');
  const verified=file=>{
    const b=raw(file),r=manifest.files.find(m=>m.file===file);
    ensure(r?.sha256===sha(b)&&r.bytes===b.length,'FILE_HASH: '+file);
    return b;
  };
  const data={action};
  for(const k of ['job','plan','layout','map','clean','summary'])data[k]=readJson(verified(k+'.json'));
  ensure(data.summary.status==='READY'&&data.summary.sourceSHA256===data.job.sourceSHA256,'RUN_STATUS');
  if(action==='walk'){
    data.cells=[];
    for(const r of data.map){
      const cell=await sharp(verified(r.file)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
      ensure(cell.info.width===data.layout.cellWidth&&cell.info.height===data.layout.cellHeight&&cell.info.channels===4&&sha(cell.data)===r.rgba,'DECODE');
      data.cells.push(cell.data);
    }
  }
  return {...data,tree:manifest.treeSHA256,manifest,verified};
}

// Returns a proposal for the normal production entry point. Never mutates
// the run, consumes shell arguments from it, or exports sprite pixels.
export async function propose({run,action,input,count,reason,keep},sharp){
  const base=await loadRun(run,action,sharp);
  ensure(typeof input==='string'&&path.isAbsolute(input)&&fs.statSync(input).isFile(),'INPUT: absolute carrier path required');
  const h=createHash('sha256');
  for await(const part of fs.createReadStream(input))h.update(part);
  ensure(h.digest('hex')===base.job.sourceSHA256,'SOURCE_HASH: regenerate the same carrier');
  const r=suggest({...base,count,reason,keep});
  r.job.input=input;
  r.report.basedOn=base.tree;
  r.report.sourceSHA256=base.job.sourceSHA256;
  return r;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [config,out]=process.argv.slice(2);
  if(!config||!out)throw new Error('node propose.mjs config.json NEW_DIR');
  const options=readJson(fs.readFileSync(config));
  const baseDir=fs.realpathSync(options.run);
  const destination=path.join(fs.realpathSync(path.dirname(path.resolve(out))),path.basename(path.resolve(out)));
  const rel=path.relative(baseDir,destination);
  ensure(path.isAbsolute(rel)||rel==='..'||rel.startsWith('..'+path.sep),'OUTPUT: choose a sibling, never a child of the approved run');
  ensure(!fs.existsSync(destination),'OUTPUT: directory exists');
  const sharp=options.action==='walk'?runtimeSharp():null;
  const {job,report}=await propose(options,sharp);
  fs.mkdirSync(destination);
  for(const [name,data] of Object.entries({job,report}))fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({action:report.action,count:report.count,budget:report.budget,stalls:report.gait?.stalls,job:path.resolve(out,'job.json')}));
}
