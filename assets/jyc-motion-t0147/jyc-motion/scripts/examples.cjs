// One-way import. Legacy scripts run only from a clean tree under work/<id>.
'use strict';
const {fs,p,assert,root,read,json,sha,rel,full,mkdir,guard,id,fresh,write,copy,files,record,verifyEntries,run,actionDir,sampleNames,sampleRoot,legacy,product,trace}=require('./core.cjs');
const ed=full('examples'), src=p.resolve(process.env.JYC_SAMPLES||p.join(root,'../角色骨骼动画-T0135'));
const old=n=>p.join(src,n),target=(a,b)=>p.join(ed,a,b);
function acquire(){
 if(fs.existsSync(ed))throw Error('Import once into a new project. Existing examples are read-only.');
 const g=p.resolve(src,'../..'),art='_资产/参考-2D骨骼动画-jyc-Spine-20261215/switchable/images/';
 const incoming=[],tracked=new Map(),entries=[];
 const add=(from,to,tags,recipe=false)=>{
   if(!fs.statSync(from).isFile())throw Error('not file: '+from);
   incoming.push({from,to,tags,recipe});
 };
 const addOld=(n,tag='both')=>add(old(n),'recipe/'+sampleRoot+'/'+n,tag,true);
 for(let d of ['tools','T0137-A','T0137-B2']){
   for(const file of fs.readdirSync(old(d)))if(/\.(?:js|mjs|cjs|json)$/.test(file)&&!/(?:lock|result|report|compare)\.json$/.test(file))addOld(d+'/'+file);
 }
 for(const n of ['validation/combined-marks.json','input/run_loop.mp4','T0137-D/allocation.json'])addOld(n,'run');
 addOld('src/metric.js');
 for(const t of ['角色骨骼动画-T0129/ref/attack_slash_4hits.mp4','角色骨骼动画-T0129/ref/original.json','角色骨骼动画-T0133-B1/src/actor-rig.js'])add(old('../'+t),'recipe/镜像/'+t,'attack',true);
 for(const n of fs.readdirSync(old('T0137-E/attack/rig/light')))add(p.join(g,art,n),'recipe/'+art+n,'attack',true);
 for(const [a,d] of Object.entries(sampleNames)){
   const base=old(d);
   for(const n of fs.readdirSync(base)){
     if(/\.(?:cjs|js|mjs)$/.test(n)||n==='viewer.html'){if(n!=='split.mjs')addOld(d+'/'+n,a)}
     else if(/\.(?:mp4|png|html|md|json)$/.test(n))add(old(d+'/'+n),a+'/original/'+n,a);
   }
   for(const sub of ['rig',...a==='attack'?['proof']:[]])for(const f of files(p.join(base,sub)))add(f,a+'/original/'+rel(base,f),a);
   if(a==='attack')addOld(d+'/proof/beforeTrim.json',a);
   for(const folder of a==='run'?['render']:['work/matte','work/render']){
     const rows=files(p.join(base,folder),f=>/F\d+\.png$/.test(f)).map(f=>{
       const r=record(f,base);tracked.set(f,r);return r;
     });
     assert.equal(rows.length,a==='run'?19:97);
   }
 }
 for(const n of ['D3/量产手册.md','T0137-B2/量产手册-补充.md','T0137-A/jyc-motion/SKILL.md','T0137-B2/jyc-motion/SKILL.md','T0137-F/第二张比较表.md','T0137-F/report.json','T0137-F/frames.json','T0137-F/run/sharing.json','T0137-F/attack/sharing.json']){
   add(old(n),'history/'+n.replace('/jyc-motion/SKILL.md','/旧操作卡.md'),'history')
 }
 for(const n of ['经验-骨骼动画-最终成品轮-F57-F74-20261221.md','结论-序列帧vs骨骼动画与动画路线-20261222.md','实验数据记录-动画量产工时与成本-20261222.md','工单-T0137-骨骼动画量产化路线-20261221.md'])add(p.join(g,'_归拢/收件箱',n),'history/'+n,'history');
 for(const n of ['pack.cjs','frames.py','pieces.py','share.py','restore.js','run-decode.js','play.mjs','texture.mjs'])add(old('T0137-F/'+n),'history/T0137-F/'+n,'history');
 for(const [path,sha8]of [['T0137-E/attack/index.html','D88AF06E'],['T0137-D/Loop/index.html','A2A3EF7C'],['T0137-A/jyc-motion/SKILL.md','80C4C8F4'],['T0137-B2/jyc-motion/SKILL.md','B7B58CA3']])assert.equal(record(old(path)).sha8,sha8);
 fresh(ed);
 for(const {from,to,tags,recipe} of incoming){
   const dst=guard(ed,p.join(ed,to));copy(from,dst);
   const r=record(dst,ed);assert.equal(sha(from),r.sha256);
   entries.push({...r,tags,recipe,source:from});tracked.set(from,{...r,absolute:from});
 }
 for(const [a,d]of Object.entries(sampleNames)){
   const base=old(d),renders=[...tracked.values()].filter(r=>r.absolute.startsWith(base+p.sep)&&/^((work\/)?(render|matte))\/F\d+\.png$/.test(r.path));
   write(target(a,'index.json'),{name:a,baseline:base,status:a==='run'?'user-accepted':'review pending; keep historical failures',main:'original/index.html',report:'original/report.json',frames:renders,recipe:entries.filter(r=>r.recipe&&[a,'both'].includes(r.tags)).map(r=>r.path)});
 }
 write(p.join(ed,'sources.json'),{root:src,files:[...tracked.values()].map(({absolute,sha256,bytes})=>({absolute,sha256,bytes}))});
 write(p.join(ed,'inventory.json'),{entries});console.log('Imported',entries.length,'files, watched',tracked.size,'originals');
}
function audit(){
 const list=json(p.join(ed,'sources.json')).files;
 const errors=list.filter(x=>!fs.existsSync(x.absolute)||fs.statSync(x.absolute).size!==x.bytes||sha(x.absolute)!==x.sha256).map(x=>x.absolute);
 if(errors.length)throw Error('original changed: '+errors.slice(0,5));return {checked:list.length,changed:errors}
}
function stage(a,b){
 const inv=json(p.join(ed,'inventory.json')).entries.filter(x=>x.recipe&&[a,'both'].includes(x.tags));
 assert(sampleNames[a]&&inv.length);verifyEntries(inv,ed);
 const dest=fresh(actionDir(a,b)),tree=p.join(dest,'isolated');
 for(const v of inv){const out=guard(tree,p.join(tree,v.path.slice('recipe/'.length)));copy(p.join(ed,v.path),out);assert.equal(sha(out),v.sha256)}
 assert(!fs.existsSync(p.join(product(a,b),'index.html')));
 write(p.join(dest,'staged.json'),{a,b,recipeFiles:inv.length,source:sha(p.join(ed,'inventory.json')),emptyOutput:true});return dest
}
function rebuild(a,b){
 const work=stage(a,b),base=legacy(a,b),D=sampleNames[a]+'/',steps=[];
 const node=(label,...args)=>steps.push(trace(work,process.execPath,args,base,label));
 const edge=(label,...args)=>node(label,'tools/edge.mjs','../'+D+label,...args);
 if(a==='run'){
   mkdir(p.join(base,D,'inspect'));
   node('select',D+'select.cjs');node('build',D+'build.cjs');edge('split','data');edge('render','measure');edge('export');node('pack',D+'pack.cjs');edge('test');edge('media');edge('seam');node('verify',D+'verify.cjs');
 }else node('attack',D+'rebuild.cjs','all');
 write(p.join(work,'build.json'),{a,b,steps});compare(a,b);
}
function compare(a,b){
 const dest=product(a,b),work=actionDir(a,b),index=json(target(a,'index.json')),ref=target(a,'original'),src=json(p.join(ref,'report.json')),out=json(p.join(dest,'report.json'));
 const checks=JSON.parse(run(require('./core.cjs').python(),[p.join(__dirname,'diff.py'),target(a,'index.json'),dest]));
 assert.equal(checks.length,a==='run'?19:194);
 const assets=files(ref).filter(f=>/^(?:rig\/|index\.html|(?:detail|seam|compare)\.png|.*\.mp4)/.test(rel(ref,f))).map(f=>{let name=rel(ref,f),out=p.join(dest,name);return {name,exact:sha(f)===sha(out),sha8:record(out).sha8}});
 const baseline={};for(const k of a==='run'?['active','geom','seam']:['quality','geometry','stock']){
    if(src[k]!==undefined){assert.deepEqual(out[k],src[k],k);baseline[k]=out[k]}
 }
 const same=checks.filter(c=>c.rgba).length,drift=assets.filter(v=>!v.exact);
 const matte=checks.filter(x=>!x.name.startsWith('work/render/')),stage=checks.filter(x=>!matte.includes(x));
 const stats=t=>({frames:t.length,matched:t.filter(x=>x.rgba).length,maxChannelDiff:Math.max(0,...t.map(x=>x.max)),maxAlphaDiff:Math.max(0,...t.map(x=>x.alpha)),differentPixels:t.reduce((s,x)=>s+x.changed,0)});
 const result={a,b,frames:checks.length,matched:same,matte:stats(matte),stage:stats(stage),checks,assets,drift,baseline,
   allImagesExact:same===checks.length&&!drift.length,
   actorAndPlayerExact:matte.every(v=>v.rgba)&&!drift.some(v=>v.name.startsWith('rig/')||v.name==='index.html')};
 write(p.join(work,'rebuild-check.json'),result);
 console.log(a,'actor',result.matte,'stage',result.stage,'byte differences',drift.map(v=>v.name));assert(result.actorAndPlayerExact);
}
module.exports={acquire,audit,rebuild,compare};
