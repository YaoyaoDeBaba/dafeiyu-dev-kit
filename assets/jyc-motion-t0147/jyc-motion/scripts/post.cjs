'use strict';
const {p,root,fs,assert,id,json,read,sha,files,copy,guard,fresh,write,record,rel,actionDir,product,modelFile,python,trace,verifyEntries}=require('./core.cjs');
const asset=n=>read(p.join(__dirname,'..','assets',n)),util=n=>p.join(__dirname,n);
const sumBytes=dir=>files(dir).reduce((n,f)=>n+fs.statSync(f).size,0);
function bundle(base,dest,name,action){
 const target=p.join(dest,name),file=modelFile(action),model=json(p.join(target,file)),shared=name==='shared';
 if(model.schema==='jyc/2')return require('./viewer.cjs').packageVariant(base,target,name,model);
 const source=n=>p.join(base,'rig',n);
 const old=read(source('player.js'));let engine=old,html=read(p.join(base,'index.html'));
 assert(html.includes(old),'inline player mismatch');
 if(shared)engine=asset('restore.js')+'\n'+engine;
 if(action==='run'){
   const term='const img=new Image();img.src=urls[view];await img.decode();';
   assert(engine.includes(term));
   engine=asset('run-decode.js')+'\n'+engine.replace(term,shared?'const img=await restorePage(model,view,key=>readStraight(urls[key]));':'const img=await readStraight(urls[view]);');
 }else if(action==='attack'){
   if(shared){
     const term='entry.ready=decode(files[k]).then';assert(html.includes(term));
     html=html.replace(term,'entry.ready=(files===images?restorePage(model,k,id=>decode(files[id])):decode(files[k])).then');
   }
 }else throw Error('unsupported rig '+action);
 html=html.replace(old,()=>engine);write(p.join(target,'player.js'),engine);
 const marker='<script id="bundle" type="application/json">',ix=html.indexOf(marker),start=ix+marker.length,end=html.indexOf('</script>',start);
 assert(ix>=0&&end>start);const data=JSON.parse(html.slice(start,end));data.model=model;
 for(const [key,v] of Object.entries(model.views))data.images[key]='data:image/webp;base64,'+fs.readFileSync(guard(target,p.join(target,v.file))).toString('base64');
 if(action==='attack'){
   data.source=json(source('attack-source.json'));write(p.join(target,'attack-source.json'),JSON.stringify(data.source));
   for(const f of files(source('light')))copy(f,p.join(target,'light',p.basename(f)));
 }
 write(p.join(dest,name+'.html'),html.slice(0,start)+JSON.stringify(data).replaceAll('<','\\u003c')+html.slice(end));
}
function optimized(a,b,suffix='post'){return p.join(actionDir(a,b),id(suffix))}
function optimize(a,b,suffix='post'){
 const work=actionDir(a,b),base=product(a,b);
 assert(fs.existsSync(p.join(base,'report.json')),'build and verify first');
 const file=modelFile(a),model=json(p.join(base,'rig',file));
 const dest=fresh(optimized(a,b,suffix)),start=a==='run'?57:0,count=a==='run'?18:a==='attack'?96:model.frames;
 const series=[{name:'frames',folder:a==='run'?'render':'work/matte',start,count}];
 if(a!=='run')series.push({name:'stage',folder:'work/render',start,count});
 const job={base,dest,file,action:a,count,start,series};write(p.join(dest,'job.json'),job);
 trace(dest,python(),[util('codec.py'),'pack',p.join(dest,'job.json')],root,'encode');
 for(const name of ['plain','shared'])bundle(base,dest,name,a);
 const c=json(p.join(dest,'codec.json'));
 const bytes={};
 for(const mode of ['original','plain','shared']){
   const src=mode==='original'?p.join(base,'rig'):p.join(dest,mode);
   const length=n=>fs.statSync(p.join(src,n)).size;
   const atlas=sumBytes(p.join(src,'atlas')),rig=length(file),player=length('player.js'),extra=a==='attack'?length('attack-source.json')+sumBytes(p.join(src,'light')):0;
   assert.equal(atlas,c.atlas[mode]);
   bytes[mode]={atlas,rig,player,extra,total:atlas+rig+player+extra};
 }
 trace(dest,process.execPath,[util('edge.mjs'),'postcheck',p.join(dest,'job.json')],root,'playback');
 const view=json(p.join(dest,'play.json'));assert(view.ok);
 const seq=Object.fromEntries(Object.entries(c.series).map(([k,{frames,...stats}])=>[k,stats]));
 const result={a,b,pages:c.pages,rawParts:c.parts,exactUnique:c.exactUnique,exactCopies:c.exact,coarseCandidates:c.candidates,baseParts:c.unique,reused:c.reused,series:seq,bytes,fullRGBA:[c.directVerified,c.inverseVerified],renderSamples:view.count,displayDifferences:view.differences,recommended:bytes.plain.total<=bytes.shared.total?'plain':'shared',gpu:view.gpu};
 write(p.join(dest,'report.json'),result);
 write(p.join(dest,'checksums.json'),files(dest,f=>!f.includes(p.sep+'logs'+p.sep)).map(f=>record(f,dest)));
 console.log(JSON.stringify(result));
}
function restore(a,b,suffix='post',out='restored'){
 const src=optimized(a,b,suffix);verifyEntries(json(p.join(src,'checksums.json')),src);
 const dir=fresh(optimized(a,b,out)),job=json(p.join(src,'job.json')),model=json(p.join(src,'shared',job.file));
 trace(dir,python(),[util('codec.py'),'restore',src,dir],root,'restore');
 const plain=p.join(src,'plain');
 for(const f of files(plain).filter(f=>!rel(plain,f).startsWith('atlas/')&&p.basename(f)!==job.file))copy(f,p.join(dir,rel(plain,f)));
 // Keep original codec behaviour by embedding the original engine for restored PNG pages.
 const original=product(a,b);if(fs.existsSync(p.join(original,'rig','player.js')))write(p.join(dir,'player.js'),read(p.join(original,'rig','player.js')),true);
 write(p.join(dir,'restore.json'),{pages:Object.keys(model.views).length,pixelFormat:'straight RGBA',source:rel(root,src),restoredAs:'PNG',verified:true,html:'Use plain.html for direct offline preview; restore is an editable rig, not an identical container.'});
 console.log('verified restored pages',Object.keys(model.views).length,dir);
}
// Re-run the current decoder against already verified pages, never re-encode
// or modify the original production batch. Useful for a decoder-only update.
function replay(a,b,revision){
 const src=optimized(a,b,'post'),job=json(p.join(src,'job.json')),base=product(a,b);
 verifyEntries(json(p.join(src,'checksums.json')),src);
 const dest=fresh(optimized(a,b,id(revision)));
 for(const mode of ['plain','shared']){
   const from=p.join(src,mode);
   for(const f of files(from)){
     const relName=rel(from,f);
     if(relName.startsWith('atlas/')||relName===job.file)copy(f,p.join(dest,mode,relName))
   }
   bundle(base,dest,mode,a)
 }
 const path=p.join(dest,'job.json');write(path,{...job,base,dest,series:[]});
 trace(dest,process.execPath,[util('edge.mjs'),'postcheck',path],root,'replay');
 const measured=json(p.join(dest,'play.json')),before=json(p.join(src,'play.json'));
 assert(measured.ok);assert.deepStrictEqual(measured.sums.source.frames,before.sums.source.frames);
 console.log('decoder check',a,measured.count,'samples',record(p.join(dest,'play.json')).sha8);
}
module.exports={optimize,restore,replay,bundle}
