import path from 'node:path';
import fs from 'node:fs';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {defaults,version} from './budget.mjs';
import {loadRun} from './propose.mjs';
import {runtimeSharp} from './sharp.mjs';
import {cycle} from './movement.mjs';
import {reviewCard,position} from './review.mjs';

const requireThat=(p,error)=>{if(!p)throw Error(error)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const json=b=>JSON.parse(b.toString('utf8').replace(/^\uFEFF/,''));
const folder=s=>typeof s==='string'&&s.length>0&&!/[:\\/\x00-\x1f]/.test(s)&&s!=='.'&&s!=='..';
const here=path.dirname(fileURLToPath(import.meta.url));
export function within(root,file,optional=false){
 requireThat(typeof file==='string'&&file.split('/').every(folder),'PATH: use a relative path under the delivery folder');
 const f=path.join(root,file);
 if(optional&&!fs.existsSync(f))return;
 requireThat(fs.realpathSync(f).startsWith(root+path.sep),'PATH: external target');
 return f;
}
export function alphaBounds(rgba,w,h){
 let first=h,last=-1;
 for(let y=0;y<h;y++){
  for(let x=0,k=4*y*w+3;x<w;x++,k+=4){
   if(rgba[k]>=128){first=Math.min(first,y);last=y;break}
  }
 }
 requireThat(last>=first,'ALPHA: no visible silhouette');
 return {first,last,h:last+1-first};
}
export function safeData(data){
 return JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
}
export function matchProof(deep,repeat,reference){
 const fields=['sha256','pixelSHA256','mapSHA256','metaSHA256','treeSHA256'];
 const d=deep?.result??deep,r=repeat?.result??repeat;
 const deepOK=d==null?null:d.pass===true&&d.deep===true&&fields.every(k=>d[k]===reference[k]);
 const sameRun=(!deep?.request?.run||!r?.reference||deep.request.run===r.reference)
    &&(!repeat?.request?.run||!r?.reference||repeat.request.run===r.reference);
 const repeatOK=r==null?null:sameRun&&r.sha256===reference.sha256&&r.comparison?.pass===true&&fields.every(k=>r.comparison[k]===true);
 return {deep:deepOK,repeat:repeatOK};
}
function detect(dir,loop){
 if(!loop)return 'attack';
 if(/移动|行走|走路|跑步|walk|run(?:ning)?\b/i.test(dir)&&!/^run-[\da-f-]{30,}$/i.test(dir))return 'walk';
 if(/施法|cast/i.test(dir))return 'cast';
 return 'idle';
}
async function card(root,opt,sharp){
 const key=opt.dir;
 requireThat(folder(key),'DIR: expected a direct child action folder');
 const folderPath=within(root,key);
 const run=await loadRun(folderPath,'preview',sharp);
 const {verified,job,plan,map,summary:s,tree}=run;
 for(const entry of run.manifest.files)verified(entry.file);
 const v=json(verified('verification.json')),meta=json(verified(s.meta)),image=verified(s.sheet);
 requireThat(v.pass&&v.frames===map.length&&v.gridRGBA===map.length&&v.clearBorder===map.length&&
  sha(image)===s.sha256&&sha(verified(s.meta))===s.metaSHA256&&sha(verified('map.json'))===s.mapSHA256,'RUN: invalid verification');
 const {cols,rows,frameCount,cellWidth:w,cellHeight:h,fps,loop}=meta;
 const action=opt.action??detect(key,loop),budget=opt.budget??defaults[action];
 requireThat(Object.hasOwn(defaults,action)&&loop===(action!=='attack'),'MODE: '+key);
 requireThat(Number.isInteger(budget)&&budget>0&&budget%6===0,'BUDGET');
 requireThat(frameCount===map.length&&frameCount===cols*rows&&fps===24&&s.count===frameCount&&meta.frameRate===fps&&
  [w,h,cols,rows,job.height].every(n=>Number.isSafeInteger(n)&&n>0)&&[meta.anchorX,meta.anchorY].every(Number.isFinite),'META: inconsistent cells or timing');
 const decoded=await sharp(image).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 requireThat(decoded.info.width===cols*w&&decoded.info.height===rows*h&&decoded.info.channels===4&&sha(decoded.data)===s.pixelSHA256,'SHEET: decoded dimensions/hash');
 const masks=[],cells=[],frames=[];
 for(let i=0;i<map.length;i++){
  const item=map[i],row=Math.floor(i/cols),col=i%cols;
  requireThat(item.output===i&&item.col===col&&item.row===row&&plan.selected.source[i]===item.source&&(!i||item.source>frames[i-1]),'MAP: order or coordinates');
  const data=Buffer.alloc(w*h*4);
  for(let y=0;y<h;y++){
   const start=4*((row*h+y)*cols*w+col*w);
   decoded.data.copy(data,4*y*w,start,start+4*w);
  }
  requireThat(sha(data)===item.rgba,'CELL: '+i);
  masks.push(alphaBounds(data,w,h));frames.push(item.source);
  if(action==='walk')cells.push(data);
 }
 const countReview=reviewCard({meta,summary:s,plan,map,verification:v,budget,reason:opt.reason});
 let trace=null,examples=null;
 if(job.review){
  trace=json(verified('trace.json'));
  requireThat(trace.schema==='dafeiyu/trace-1'&&trace.sourceSHA256===job.sourceSHA256&&
    trace.inputs?.length===frames.length&&trace.inputs.every((q,g)=>q.g===g&&q.i===frames[g]&&q.pts===map[g].pts&&
      q.f===(job.review.originalByInput?.[q.i]??null)&&q.editedPts===(plan.selected.editedPts?.[g]??q.pts)&&
      q.decision===(job.review.hits.includes(q.i)?'hit':job.events.includes(q.i)?'keep':'sampled')),'TRACE: inconsistent input decisions');
 }
 if(opt.thumbnails){
  const table=json(fs.readFileSync(within(root,opt.thumbnails)));
  requireThat(table.sourceSHA256===job.sourceSHA256&&Array.isArray(table.thumbnails),'THUMBNAILS: wrong input');
  examples=frames.map(i=>{
   const s=table.thumbnails[i];
   requireThat(typeof s==='string'&&s.length<=2e6&&/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(s),'THUMBNAILS: expected a local WebP preview');
   return s;
  });
 }
 let originalByInput=opt.originalByInput;
 requireThat(originalByInput==null||typeof originalByInput==='object','ORIGINAL_MAP: expected an input-to-original map');
 if(originalByInput==null&&Array.isArray(opt.originalFrames)){
  requireThat(opt.originalFrames.length===map.length,'ORIGINAL_MAP: expected one original F per exported cell');
  originalByInput=[];
  map.forEach((item,g)=>{
   const f=opt.originalFrames[g];
   if(Number.isSafeInteger(f)&&f>=0)originalByInput[item.source]=f;
  });
 }
 if(trace&&originalByInput!=null)requireThat(trace.inputs.every(q=>q.f===null||originalByInput[q.i]===q.f),'TRACE: conflicting original frame map');
 originalByInput??=job.review?.originalByInput;
 const positions=map.map((_,g)=>position(map,g,originalByInput));
 const file=part=>key+'/'+part;
 const files={sheet:file(s.sheet),meta:file(s.meta),csv:file('map.csv'),frames:file('frames'),proof:file('verification.json')};
 if(trace)files.trace=file('trace.json');
 const proof=type=>{
  const rel=opt[type]??('核验/'+key+'/'+type+'.json');
  const where=within(root,rel,opt[type]===undefined);
  if(where){files[type]=rel;return json(fs.readFileSync(where))}
 };
 const deep=proof('deep'),repeat=proof('repeat'),checks=matchProof(deep,repeat,{...s,treeSHA256:tree});
 const marks=(opt.hits??job.review?.hits??[]).map(f=>{
  const ix=frames.indexOf(f);requireThat(ix>=0,'EVENT: requested source F'+f+' was not exported');
  return ix;
 });
 requireThat(new Set(marks).size===marks.length,'EVENT: duplicate');
 const gait=action==='walk'?cycle(cells,frames,meta,job.height):null;
 const prior=opt.prior??null;
 requireThat(prior===null||Number.isSafeInteger(prior)&&prior>0,'PRIOR');
 const issues=[...s.warnings];
 if(gait?.stalls)issues.push('GAIT_REVIEW');
 if(frameCount!==budget&&!(typeof opt.reason==='string'&&opt.reason.trim()))issues.push('BUDGET_REVIEW');
 for(const code of countReview.review)if(!issues.includes(code))issues.push(code);
 if(masks[0].h!==job.height)issues.push('FIRST_POSE');
 return {action,name:opt.name??key,meta,files,frames,masks,budget,prior,reason:opt.reason??'',marks,
  countReview,positions,trace,examples,contacts:map.flatMap((r,i)=>r.inputContact?.length?[i]:[]),
  gaps:trace?trace.inputs.flatMap((q,i)=>i&&q.editedPts-trace.inputs[i-1].editedPts+1e-6>=5/24?[i]:[]):[],
  target:job.height,height:v.anchor.height,anchorError:v.anchor.error,checks,green:v.green,clear:v.clearBorder,
  warnings:issues,review:s.review??[],speed:plan.selected.speed,excluded:plan.loop?.excludedReturn,
  seam:plan.loop?.exportSeam?.ratio,duplicates:plan.selected.nearDuplicates,
  gait:gait?{stalls:gait.stalls,ambiguous:gait.ambiguous,min:gait.shift?.min,failures:gait.pairs.filter(x=>x.stall).map(x=>[x.from,x.to])}:null,
  sha8:s.sha256.slice(0,8),tree8:tree.slice(0,8)};
}

export async function loadWorkbench(assetRoot,config,sharp=runtimeSharp()){
 const root=fs.realpathSync(assetRoot);
 requireThat(!fs.existsSync(path.join(root,'manifest.json'))||!fs.existsSync(path.join(root,'job.json')),'ROOT: pass the parent, never write into a sealed run');
 if(!config){
  const f=within(root,'验收配置.json',true);
  config=f?json(fs.readFileSync(f)):{};
 }
 const options=config.actions??fs.readdirSync(root,{withFileTypes:true})
  .filter(d=>d.isDirectory()&&['summary.json','map.json','manifest.json'].every(f=>fs.existsSync(path.join(root,d.name,f)))).map(d=>({dir:d.name}));
 requireThat(Array.isArray(options)&&options.length&&new Set(options.map(a=>a.dir)).size===options.length,'ACTIONS: no distinct official runs');
 const actions=[];
 for(const optionsForAction of options)actions.push(await card(root,optionsForAction,sharp));
 const links=config.links??[];
 for(const l of links)within(root,l.path);
 return {title:config.title??path.basename(root),ticket:config.ticket??'',version,actions,links};
}

export async function makeWorkbench(assetRoot,outName='验收工作台.html',config){
 const root=fs.realpathSync(assetRoot);
 requireThat(folder(outName)&&/\.html$/i.test(outName),'OUTPUT: new .html filename only');
 const out=path.join(root,outName);
 requireThat(!fs.existsSync(out),'OUTPUT: file exists');
 const data=await loadWorkbench(root,config);
 const template=fs.readFileSync(path.join(here,'workbench.html'),'utf8');
 const html=template.replace('__WORKBENCH_PAYLOAD__',()=>safeData(data));
 fs.writeFileSync(out,html,{flag:'wx'});
 return {out,sha256:sha(html),version,actions:data.actions.map(a=>({name:a.name,count:a.frames.length,budget:a.budget,first:a.masks[0].h,checks:a.checks,stalls:a.gait?.stalls}))};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const [root,out]=process.argv.slice(2);
 if(!root)throw Error('node workbench.mjs ASSET_ROOT [new-file.html]');
 console.log(JSON.stringify(await makeWorkbench(root,out)));
}
