'use strict';
// jyc/2 review desk. All productions, codecs and offline reissues use this renderer.
// A reissue reads only data from the old page, never the embedded player or script.
const C=require('./core.cjs');
const {p,fs,id,assert,root,full,guard,read,json,write,fresh,record,sha,verifyEntries,modelFile,actionDir,product,sampleNames}=C;
const asset=name=>p.join(__dirname,'..','assets',name);
const txt=n=>read(asset(n)),version='jyc/desk-1';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dataImage=(file,codec)=>'data:image/'+codec+';base64,'+fs.readFileSync(file).toString('base64');
const mark='<script id="bundle" type="application/json">';
function parse(file){
 const html=read(file),pos=html.indexOf(mark),end=html.indexOf('</script>',pos+mark.length);
 assert(pos>=0&&end>pos+mark.length,'missing jyc/2 JSON bundle');
 const {model,images,originals,start,desk}=JSON.parse(html.slice(pos+mark.length,end));
 assert.equal(model?.schema,'jyc/2','expected jyc/2, use original rebuilders for legacy run and attack');
 return {model,images,originals,start,desk};
}
function config(model,start,source={}){
 const n=model.frames,valid=f=>Number.isSafeInteger(f)&&f>=0&&f<n;
 assert.equal(model.schema,'jyc/2');
 assert(Number.isInteger(n)&&n>=2&&model.fps>0&&Number.isFinite(model.fps),'frames/fps');
 assert(Number.isSafeInteger(start)&&start>=0,'source frame offset');
 assert(model.keys?.[0]===0&&model.keys.every((k,i)=>valid(k)&&(!i||model.keys[i-1]<k)&&Object.hasOwn(model.views,k)),'ordered pose keys');
 assert(model.timeline?.length===n&&model.timeline.every(row=>model.keys.includes(row.key)),'invalid timeline');
 const [l,t,r,b]=model.bounds;
 assert([l,t,r,b].every(Number.isInteger)&&l>=0&&t>=0&&r>l&&b>t&&r<=model.width&&b<=model.height,'film crop');
 if(source.version)assert.equal(source.version,version,'unsupported review metadata');
 for(const name of ['id','frames','fps','bounds'])if(source[name]!=null)assert.deepEqual(source[name],model[name],'mismatched '+name);
 if(source.start!=null)assert.equal(source.start,start,'reference offset');
 const character=source.character||'姜月初';
 assert(typeof character==='string'&&typeof model.title==='string','character and title required');
 const events=model.events?.length?model.events:model.keys;
 const auto=Array.from(new Set(Array.from({length:Math.min(events.length,4)},(_,i)=>events[Math.round(i*(events.length-1)/Math.max(1,Math.min(events.length,4)-1))])));
 const show=source.show?.length?source.show:auto.map((f,i)=>[f,'姿势 '+(i+1)]);
 const detail=source.detail||[];
 for(const [i,list] of [show,detail].entries()){
   assert(Array.isArray(list),'review list');for(const item of list){
     assert(Array.isArray(item)&&valid(item[0])&&typeof item[1]==='string'&&item[1].trim(),'review marker outside playback or missing label');
     if(i) {
       const box=item[2];assert(box?.length===4&&box.every(Number.isFinite),'invalid detail box');
       const [x,y,w,h]=box;
       assert(w>0&&h>0&&x>=l&&y>=t&&x+w<=r&&y+h<=b,'detail outside display bounds at F'+(start+item[0]));
     }
   }
 }
 const seam=n===2?[[1,'末帧'],[0,'首帧']]:n===3?[[2,'末帧'],[0,'首帧'],[1,'第二帧']]:[[n-2,'倒数第二帧'],[n-1,'末帧'],[0,'首帧'],[1,'第二帧']];
 return {version,character,show:show.map(([f,label])=>[f,label]),detail:detail.map(([f,label,box])=>[f,label,box]),seam};
}
function validate(data){
 const {model,images,originals,start,desk}=data;
 assert.equal(desk.version,version);
 assert.equal(Object.keys(images).length,Object.keys(model.views).length,'atlas count');
 assert.equal(Object.keys(originals).length,model.frames,'reference count');
 for(let i=0;i<model.frames;i++)assert(originals[i]?.startsWith('data:image/jpeg;base64,/9j/'),'missing/local JPEG required F'+(i+start));
 for(const [key,view] of Object.entries(model.views)){
   const prefix=view.file.endsWith('.webp')?'data:image/webp;base64,UklGR':'data:image/png;base64,iVBORw0K';
   assert(images[key]?.startsWith(prefix),'missing/invalid local atlas '+key)
 }
}
function engine(mode){
 const player=txt('player.js');
 if(mode==='png')return player;
 assert(['plain','shared'].includes(mode),'unknown codec');
 const call='await decodePage(urls[key])';
 assert(player.includes(call),'update atlas decoder binding');
 const shared=mode==='shared';
 return txt('run-decode.js')+'\n'+(shared?txt('restore.js')+'\n':'')+player.replace(call,shared?'await restorePage(model,key,k=>readStraight(urls[k]))':'await readStraight(urls[key])');
}
function render(data,mode='png'){
 const {model,start,desk}=data,[l,t,r,b]=model.bounds;
 validate(data);
 const fields={CHARACTER:escape(desk.character),TITLE:escape(model.title),SUBTITLE:escape(model.subtitle),RANGE:'原片 F'+start+' – F'+(start+model.frames-1),
   END:model.frames-1,FPS:model.fps,DURATION:+(model.frames/model.fps).toFixed(3),W:r-l,H:b-t,
   ENGINE:engine(mode),STAGE:txt('paper.js'),CONTROLLER:txt('controls.js'),
   // Canonical order keeps an optimized export and a viewer-only reissue byte-identical.
   DATA:JSON.stringify({model,images:data.images,originals:data.originals,start,desk}).replaceAll('<','\\u003c')};
 return txt('viewer.html').replace(/__([A-Z]+)__/g,(_,k)=>{assert(Object.hasOwn(fields,k),k);return fields[k]});
}
function atlas(dir,m){
 const images={};for(const [k,v] of Object.entries(m.views)){
   assert(/^atlas\/[A-Za-z0-9_-]+\.(png|webp)$/.test(v.file),'expected an atlas filename');
   images[k]=dataImage(guard(dir,p.resolve(dir,v.file)),v.file.endsWith('.webp')?'webp':'png');
 }return images;
}
function description(data,mode){
 const {model:m,start,desk}=data;
 return {id:m.id,title:m.title,frames:m.frames,fps:m.fps,start,stop:start+m.frames-1,keys:m.keys,bounds:m.bounds,mode,desk};
}
function build(ctx){
 const {cfg,output,input}=ctx,dir=p.join(output,'rig'),m=json(p.join(dir,modelFile(cfg.id)));
 assert.equal(read(p.join(dir,'player.js')),engine('png'),'rig player differs from bundled runtime');
 const start=cfg.start||0,desk=config(m,start,cfg),originals={};
 for(let f=0;f<m.frames;f++)originals[f]=dataImage(p.join(input,'ref','F'+String(f).padStart(2,'0')+'.jpg'),'jpeg');
 const data={model:m,images:atlas(dir,m),originals,start,desk};
 write(p.join(output,'index.html'),render(data));
 write(p.join(output,'viewer.json'),description(data,'png'));
 return desk;
}
function packageVariant(base,target,mode,model){
 const {originals,start,desk}=parse(p.join(base,'index.html'));
 const spec=desk??readSpec(base);
 const data={model,originals,start,images:atlas(target,model),desk:config(model,start,spec)};
 write(p.join(target,'player.js'),engine(mode));
 write(p.join(p.dirname(target),mode+'.html'),render(data,mode));
}
function readSpec(dir){
 const labels=guard(dir,p.join(dir,'proof','labels.json'));
 if(fs.existsSync(labels))return json(labels).cfg;
 const desc=guard(dir,p.join(dir,'viewer.json'));
 if(fs.existsSync(desc))return json(desc).desk;
 return undefined;
}
function outputDir(tag){return guard(root,full('work/viewers/'+id(tag)))}
function generate(a,b,c,d){
 const delivery=a==='--delivery',single=a==='--file';
 let base,post,action,tag,source;
 if(delivery){
   action=id(b);tag=id(d);
   base=guard(root,full('deliveries/'+action+'/'+id(c)));
   const manifest=json(guard(base,p.join(base,'manifest.json')));
   assert.equal(manifest.action,action);assert.equal(manifest.version,c);
   verifyEntries(manifest.files,base);
   post=p.join(base,'post');
 }else if(single){
   tag=id(c);source=guard(root,full(b));assert(/\.html$/i.test(source),'one local HTML file required');
   base=p.dirname(source);
 }else{
   action=id(a);tag=id(c);
   assert(!Object.hasOwn(sampleNames,action),'legacy sample, use its original viewer');
   base=product(a,id(b));post=p.join(actionDir(a,b),'post');
 }
 const dest=outputDir(tag);
 assert(!fs.existsSync(dest),'refusing existing viewer output: '+dest);
 const file=source||guard(base,p.join(base,'index.html'));
 const first=parse(file),cfg=first.desk||readSpec(base),m=first.model;
 if(action)assert.equal(m.id,action,'different action in bundle');
 const desk=config(m,first.start,cfg);first.desk=desk;validate(first);
 const mode=Object.values(m.views).some(q=>q.predict?.length)?'shared':m.views[0].file.endsWith('.webp')?'plain':'png';
 const pages=[['index.html',mode]];
 if(post&&fs.existsSync(guard(root,p.join(post,'checksums.json')))){
   verifyEntries(json(p.join(post,'checksums.json')),post);
   for(const k of ['plain','shared'])pages.push([k+'.html',k]);
 }
 const info={...description(first,mode),source:record(file),sourceType:delivery?'delivery':single?'standalone':'production',files:[]};
 fresh(dest);
 for(const [name,variant] of pages){
   const input=name==='index.html'?file:guard(post,p.join(post,name)),data=input===file?first:parse(input);
   assert.equal(data.model.id,m.id);assert.equal(data.start,first.start);assert.deepEqual(data.model.keys,m.keys);assert.deepEqual(data.model.bounds,m.bounds);
   assert.equal(data.model.frames,m.frames);assert.equal(data.model.fps,m.fps);
   assert.deepEqual(data.model.timeline,m.timeline,'timeline drift');
   if(input!==file)assert.deepEqual(data.originals,first.originals,'reference drift');
   data.desk=desk;
   const out=p.join(dest,name);
   write(out,render(data,variant));
   info.files.push({...record(out,dest),mode:variant});
 }
 const original=post&&p.join(post,'play.json');
 if(original&&fs.existsSync(original)){
   const play=json(original);assert(play.ok);info.expected=play.sums.source.frames;
   assert.equal(info.expected.length,m.frames+1);
 }
 write(p.join(dest,'viewer.json'),info);
 console.log('viewer',dest,info.id,info.frames+' frames',info.files.map(f=>f.path+' '+f.sha8).join(', '));
 return info;
}
function test(tag){
 const dir=outputDir(tag),info=json(p.join(dir,'viewer.json'));verifyEntries(info.files,dir);
 traceViewer(dir,tag);
 const result=json(p.join(dir,'proof','interaction.json'));assert(result.ok);
 console.log('viewer-check',result.id,result.checks.length,'checks',result.pages.map(q=>q.name+' '+q.count).join(', '),record(p.join(dir,'proof/interaction.json')).sha8);
 return result;
}
function traceViewer(dir,tag){
 C.trace(dir,process.execPath,[p.join(__dirname,'edge.mjs'),'viewer-test',tag],root,'interaction');
}
// These tests need neither a browser nor a second character.
function selfTest(source){
 const first=parse(source),{model:m,desk}=first;
 const negatives=[],reject=(name,fn)=>{assert.throws(fn,name);negatives.push(name)};
 const patch=props=>config(m,first.start,{...desk,...props});
 reject('endpoint as key',()=>patch({show:[[m.frames,'invalid']]}));
 reject('out of view detail',()=>patch({detail:[[0,'invalid',[-1,0,20,20]]]}));
 reject('different film origin',()=>patch({start:first.start+1}));
 reject('unknown metadata version',()=>patch({version:'invalid'}));
 reject('timeline with missing view',()=>config({...m,timeline:m.timeline.map((k,i)=>i?k:{...k,key:999})},first.start,desk));
 reject('external reference',()=>validate({...first,originals:{...first.originals,0:'https://invalid.example/0.jpg'}}));
 reject('missing atlas',()=>validate({...first,images:{}}));
 const brief=config(m,first.start,{});
 assert(brief.show.length>0&&brief.detail.length===0);
 const hostile='<img src=x onerror=bad()></script>';
 const escaped=render({...first,desk:patch({character:hostile}),model:{...m,title:hostile}});
 assert(!escaped.includes(hostile)&&escaped.includes('&lt;img')&&escaped.includes('\\u003cimg'));
 return {negatives,autoMarkers:brief.show.length,escaped:true}
}
module.exports={build,parse,config,validate,render,engine,packageVariant,generate,test,outputDir,version,selfTest};
