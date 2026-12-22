'use strict';
const C=require('./core.cjs');
const {fs,p,root,home,id,assert,json,read,files,record,guard,sha,fresh,full,copy,write,verifyEntries,run,trace,rel,python}=C;
const os=require('node:os'),cli=p.join(__dirname,'motion.cjs');
const skill=p.resolve(__dirname,'..'),version='1.2.0';
function docs(){
 const markers=[];
 for(const doc of files(skill).filter(n=>n.endsWith('.md'))){
   for(const [,relative]of read(doc).matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)){
     if(/^https?:\/\//.test(relative))throw Error('unexpected online skill dependency');
     const file=guard(skill,p.resolve(p.dirname(doc),relative));assert(fs.existsSync(file),'broken link '+file);
     markers.push([rel(skill,doc),relative])
   }
 }
 const text=read(p.join(skill,'SKILL.md'));
 assert(/^---\r?\nname: jyc-motion\r?\ndescription: .+\r?\n---/.test(text));assert(text.split(/\r?\n/).length<500);
 const qt=p.join(os.homedir(),'.codex/skills/.system/skill-creator/scripts/quick_validate.py');
 let external='not installed (built-in format check only)';
 if(fs.existsSync(qt)){
   for(const v of ['python','py',process.env.JYC_VALIDATOR_PYTHON].filter(Boolean)){
     let yaml=false;
     try{yaml=run(v,['-c','import yaml; print(1)'],root,{stdio:['ignore','pipe','ignore']}).trim()==='1'}catch{}
     if(yaml){external=run(v,[qt,skill]).trim();assert(external.includes('valid!'));break}
   }
 }
 return {external,links:markers}
}
function negative(dir){
 const results=[],reject=(k,fn)=>{assert.throws(fn,k);results.push(k)};
 const ef=p.join(dir,'probe.bin');write(ef,Buffer.from([23,0,4,12]));let ref=record(ef,dir);
 reject('missing source',()=>verifyEntries([{...ref,path:'no-such-input'}],dir));
 reject('overwriting existing work',()=>fresh(dir));
 reject('outside output',()=>guard(root,p.resolve(root,'../input')));
 reject('parent directory',()=>id('..'));
 reject('invalid label',()=>id('run/attack'));
 write(ef,Buffer.from([23,0,4,13]),true);
 reject('different bytes, same size',()=>verifyEntries([ref],dir));
 const fixture=p.join(dir,'bad.webp');write(fixture,Buffer.from('RIFFxxxxxxxxWEBPxxxx'));
 reject('corrupt WebP',()=>run(python(),['-c','import sys;from PIL import Image;Image.open(sys.argv[1]).load()',fixture],dir,{stdio:'ignore'}));
 const gate=require('./gates.cjs').selftest();
 return {io:results,gates:gate};
}
function doctor(label='d'+Date.now()){
 const d=fresh(full('checks/'+id(label))),started=new Date().toISOString();
 assert(+process.versions.node.split('.')[0]>=24,'Node.js 24 or newer required');
 const py=python(),detail={started,version,commands:{node:process.version,python:run(py,['-c','import sys,PIL,numpy;print(sys.executable,sys.version,PIL.__version__,numpy.__version__)']).trim()}};
 for(const cmd of ['ffmpeg','ffprobe'])detail.commands[cmd]=run(cmd,['-version']).split('\n')[0].trim();
 detail.commands.edge=['C:/Program Files (x86)','C:/Program Files'].map(d=>d+'/Microsoft/Edge/Application/msedge.exe').find(v=>fs.existsSync(v));
 assert(detail.commands.edge);
 const inv=json(full('examples/inventory.json'));
 detail.inputs=verifyEntries(inv.entries,full('examples'));detail.skill=docs();detail.negative=negative(d);
 const runStep=(tool,args,tag)=>trace(d,tool,args,root,tag);
 const tests=['codec','measure'].map(tag=>runStep(py,[p.join(__dirname,tag+'.py'),'test'],tag));
 const batch='probe-'+id(label);id(batch);
 for(const verb of ['sample','preflight','build','inspect','optimize','restore','verify','bench'])tests.push(runStep(process.execPath,[cli,verb,'fixture',batch],verb));
 const work=C.actionDir('fixture',batch),out=C.product('fixture',batch);
 for(const [from,name]of [[p.join(out,'report.json'),'test.json'],[p.join(work,'post/report.json'),'post.json'],[p.join(work,'restored/restore.json'),'restore.json'],[p.join(out,'proof/capture.json'),'capture.json']])copy(from,p.join(d,name));
 for(const name of ['inspection.json','preflight.json','bench.json'])copy(p.join(work,name),p.join(d,name));
 const inspected=json(p.join(d,'inspection.json')),bench=json(p.join(d,'bench.json'));
 assert.equal(inspected.sum.platePixelLoss,0);assert.equal(inspected.sum.opaqueChanged,0);
 for(const v of Object.values(bench.variants))assert(v.hz>0&&v.unique>1,'no visible playback');
 const report=json(p.join(d,'test.json')),post=json(p.join(d,'post.json'));
 assert(report.artGate&&report.operational&&report.geometry.edit.failed===0&&report.geometry.edit.minPixelChange>0);
 assert(post.exactCopies>0&&post.reused>post.exactCopies&&post.displayDifferences.shared.length===0);
 // A different rig, resolution, marker count and source offset from the idle package.
 const V=require('./viewer.cjs'),tag=id('desk-'+label),file=p.join(out,'index.html');
 detail.viewer=V.selfTest(file);
 tests.push(runStep(process.execPath,[cli,'viewer','fixture',batch,tag],'viewer'));
 tests.push(runStep(process.execPath,[cli,'viewer-check',tag],'viewer-check'));
 const desk=V.outputDir(tag),checked=json(p.join(desk,'proof/interaction.json'));
 assert(checked.ok&&checked.pages.length===3&&checked.pages.every(t=>t.loop&&!t.differences.length));
 assert.equal(sha(file),sha(p.join(desk,'index.html')),'production vs manual reissue');
 for(const name of ['plain','shared'])assert.equal(sha(p.join(work,'post',name+'.html')),sha(p.join(desk,name+'.html')),'post vs manual reissue');
 assert.throws(()=>V.generate('fixture',batch,tag),'duplicate review write must fail');
 detail.viewer.negatives.push('duplicate review writes refused');
 Object.assign(detail.viewer,{version:V.version,identicalReissue:true,checks:checked.checks.length,layouts:checked.layouts.length,pages:checked.pages.length});
 copy(p.join(desk,'proof/interaction.json'),p.join(d,'viewer.json'));
 const noWrite=sha(p.join(out,'index.html'));
 assert.throws(()=>run(process.execPath,[cli,'build','fixture',batch],root,{stdio:'ignore'}),'duplicate build must fail');
 assert.equal(noWrite,sha(p.join(out,'index.html')));detail.negative.io.push('duplicate production writes refused');
 detail.tests=tests;detail.fixture={batch,artGate:report.artGate,edit:report.geometry.edit,samples:report.geometry.samples,exact:post.exactCopies,near:post.reused-post.exactCopies,play:post.renderSamples,network:report.offline.network,errors:report.offline.errors};
 detail.completed=new Date().toISOString();detail.pass=true;
 write(p.join(d,'doctor.json'),detail);console.log('doctor OK',d,JSON.stringify(detail.fixture),detail.skill.external);
 return detail
}
function manifest(tag,kind='tool'){
 id(tag);
 assert(['tool','portable'].includes(kind),'manifest TAG [tool|portable]');
 const dest=fresh(full('releases/'+tag));
 const folders=['jyc-motion','projects','checks','examples'];
 for(const f of ['实施计划.md','工具交付.md','README.md','验收台更新说明.md'])if(fs.existsSync(full(f)))copy(full(f),p.join(dest,f));
 for(const folder of folders){
    const src=folder==='jyc-motion'?skill:full(folder);
    if(!fs.existsSync(src))continue;
    for(const file of files(src,(_,e)=>!['__pycache__','.git','node_modules'].includes(e.name)&&!e.name.endsWith('.pyc'))){
      copy(file,p.join(dest,folder,rel(src,file)))
    }
 }
 if(kind==='portable'){
   for(let a of ['run','attack']){
     const rows=json(p.join(dest,'examples',a,'index.json')).frames;
     for(const row of rows){
       const source=full('examples/'+a+'/frames/'+row.path);
       const f=fs.existsSync(source)?source:row.absolute;
       assert.equal(sha(f),row.sha256);const out=guard(dest,p.join(dest,'examples',a,'frames',row.path));if(!fs.existsSync(out))copy(f,out)
     }
   }
 }
 const payload={id:tag,kind,version,created:new Date().toISOString(),root:dest,entry:'jyc-motion/scripts/motion.cjs',skill:'jyc-motion/SKILL.md',
 files:files(dest).map(f=>record(f,dest))};
 const file=p.join(dest,'manifest.json');write(file,payload);verifyEntries(payload.files,dest);
 const info=record(file,root);write(full('manifests/'+tag+'.json'),info);
 if(!fs.existsSync(full('manifest.json')))write(full('manifest.json'),payload);
 console.log('snapshot',info.absolute,info.sha8,payload.files.length,payload.files.reduce((n,x)=>n+x.bytes,0));return info
}
function check(tag){
 const index=tag?full('releases/'+id(tag)+'/manifest.json'):full('manifest.json');
 if(tag)assert.equal(sha(index),json(full('manifests/'+tag+'.json')).sha256);
 const payload=json(index);
 const dir=tag||fs.existsSync(p.join(root,'jyc-motion','scripts','motion.cjs'))&&!fs.existsSync(p.join(root,'releases',payload.id,'manifest.json'))?p.dirname(index):full('releases/'+id(payload.id));
 assert.equal(sha(index),sha(p.join(dir,'manifest.json')));
 const r=verifyEntries(payload.files,dir);console.log('verified',dir,JSON.stringify(r));return r
}
module.exports={doctor,manifest,check};
