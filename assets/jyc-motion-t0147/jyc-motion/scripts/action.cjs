'use strict';
const C=require('./core.cjs'),L=require('./layers.cjs');
const {fs,p,assert,root,read,json,sha,write,copy,files,record,rel,guard,id,mkdir,run,trace,python,fresh,actionDir,product,modelFile,sampleNames}=C;
const util=n=>p.join(__dirname,n);
const viewer=require('./viewer.cjs').build;
function encode(ctx){
 const {output,cfg}=ctx,N=cfg.frames,fps=cfg.fps,repeat=cfg.repeats||3;
 const ff=args=>run('ffmpeg',['-hide_banner','-v','error','-nostdin','-xerror',...args],output);
 const dst=['-an','-c:v','libx264','-profile:v','high','-preset','fast','-crf','15','-pix_fmt','yuv420p','-color_trc','bt709','-color_primaries','bt709','-colorspace','bt709','-movflags','+faststart','-threads','6'];
 const seq=(name,rate=fps,ext='jpg')=>['-framerate',String(rate),'-start_number','0','-i','work/'+name+'/F%02d.'+ext];
 ff([...seq('render',fps,'png'),'-vf','scale=out_color_matrix=bt709,format=yuv420p','-frames:v',String(N),...dst,'cycle.mp4']);
 ff(['-stream_loop',String(repeat-1),'-i','cycle.mp4','-map','0:v:0','-c','copy','-movflags','+faststart',cfg.id+'.mp4']);
 const filter='scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,fps='+fps+',setpts=PTS-STARTPTS';
 ff([...seq('normal'),...seq('slow',fps/4),'-filter_complex','[0:v]'+filter+'[one];[1:v]'+filter+'[slow];[one][slow]concat=n=2:v=1:a=0[out]','-map','[out]','-r',String(fps),...dst,'compare.mp4']);
}
function exportAction(a,b){
 if(sampleNames[a])throw Error('Use build for a clean example rebuild. Its export is included.');
 const ctx=L.get(a,b),{dir,cfg,output,input}=ctx;
 viewer(ctx);
 const src=p.join(input,'src');mkdir(src);
 run('ffmpeg',['-v','error','-f','rawvideo','-s',cfg.width+'x'+cfg.height,'-pix_fmt','rgba','-framerate',String(cfg.fps),'-i',p.join(input,'source.rgba'),'-start_number','0',p.join(src,'F%02d.png')]);
 trace(dir,process.execPath,[util('edge.mjs'),'capture',a,b],root,'capture');
 encode(ctx);return ctx;
}
function measure(a,b){
 if(sampleNames[a])return require('./gates.cjs').example(a,b);
 const ctx=L.get(a,b),{dir,recipe,cfg,output,input}=ctx;
 const labels=L.series(cfg.frames+1).map(f=>recipe.label(f,{cfg}));
 const spec={cfg,labels,input,output};
 write(p.join(output,'proof/labels.json'),spec);
 trace(dir,python(),[util('measure.py'),p.join(output,'proof/labels.json')],root,'measure');
 return require('./gates.cjs').score(a,b);
}
function review(a,b){
 const out=product(a,b),names=['index.html','cycle.mp4',a+'.mp4','compare.mp4','compare.png','detail.png','seam.png','report.json','rig/'+modelFile(a)];
 const items=names.map(n=>record(p.join(out,n),out));
 const doc=items.map(o=>[o.path,o.sha8,o.bytes].join('  ')).join('\n');
 console.log(out+'\n'+doc);
 return items
}
function verify(a,b){
 const dir=actionDir(a,b),out=product(a,b),old=Object.hasOwn(sampleNames,a);
 if(old){
   const t=json(p.join(dir,'rebuild-check.json'));assert(t.actorAndPlayerExact);
   const original=json(p.join(root,'examples',a,'original','report.json'));
   const now=json(p.join(out,'report.json'));
   for(const k of Object.keys(t.baseline))assert.deepEqual(now[k],original[k]);
   for(const row of t.assets.filter(x=>x.exact))assert.equal(sha(p.join(out,row.name)),sha(p.join(root,'examples',a,'original',row.name)),row.name);
 }else{
   const report=json(p.join(out,'report.json'));
   C.verifyEntries(report.files,out);
   assert.equal(sha(p.join(out,'index.html')),json(p.join(out,'proof/capture.json')).html);
   assert(report.operational,'offline/loop/slot check failed');
 }
 const checks=p.join(dir,'post/checksums.json');if(fs.existsSync(checks))C.verifyEntries(json(checks),p.dirname(checks));
 console.log(a,'package and dependencies OK. See independent art gates.');return review(a,b)
}
function build(a,b){
 if(!fs.existsSync(actionDir(a,b)))L.sample(a,b);
 L.build(a,b);exportAction(a,b);measure(a,b);verify(a,b);
}
function deliver(a,b,version){
 assert(!sampleNames[a]&&a!=='fixture','examples are read-only');id(version);
 const src=actionDir(a,b),out=product(a,b),dest=p.join(root,'deliveries',a,version);verify(a,b);
 for(const f of ['post/report.json','restored/restore.json','recipe/action.cjs'])assert(fs.existsSync(p.join(src,f)),'required '+f);
 assert(fs.existsSync(p.join(out,'交付说明.md')),'write the visual review before delivery');
 fresh(dest);
 for(const file of files(out,(_,e)=>e.name!=='work'))copy(file,p.join(dest,rel(out,file)));
 for(const d of ['recipe','post']){
   const base=p.join(src,d);
   for(const f of files(base,(_,e)=>d==='recipe'||e.name!=='logs')){
     const name=rel(base,f);
     if(d==='post'&&['checksums.json','job.json'].includes(name))continue;
     copy(f,p.join(dest,d,name))
   }
 }
 const post=p.join(dest,'post'),job=json(p.join(src,'post/job.json'));
 write(p.join(post,'job.json'),{...job,base:dest,dest:post});
 write(p.join(post,'checksums.json'),files(post).map(f=>record(f,post)));
 for(const n of ['sample.json','assembly.json','preflight.json','inspection.json','regions.png','regions.json','bench.json','survey.json','restored/restore.json']){
   const f=p.join(src,n);if(fs.existsSync(f))copy(f,p.join(dest,'proof',p.basename(n)));
 }
 const hist=json(p.join(dest,'report.json'));
 hist.rebuiltFrom=hist.files;hist.files=hist.files.map(row=>record(p.join(dest,row.path),dest));hist.delivery=dest;
 write(p.join(dest,'report.json'),hist,true);
 const entries=files(dest).map(f=>record(f,dest));write(p.join(dest,'manifest.json'),{action:a,source:rel(root,src),version,files:entries});
 C.verifyEntries(entries,dest);console.log('delivered',dest,entries.length,record(p.join(dest,'manifest.json')).sha8);
}
// The delivery is verifiable without the work cache and without the source film.
function audit(a,b,expect){
 const folder=p.join(root,'deliveries',id(a),id(b)),index=p.join(folder,'manifest.json'),hash=sha(index);
 if(expect){assert(/^(?:[a-f0-9]{8}|[a-f0-9]{64})$/i.test(expect));assert(hash.startsWith(expect.toLowerCase()),'delivery hash')}
 const manifest=json(index);assert.equal(manifest.action,a);assert.equal(manifest.version,b);
 const summary=C.verifyEntries(manifest.files,folder),report=json(p.join(folder,'report.json'));
 assert.deepEqual(files(folder).map(f=>rel(folder,f)).sort(),[...manifest.files.map(v=>v.path),'manifest.json'].sort());
 C.verifyEntries(report.files,folder);
 const post=p.join(folder,'post');C.verifyEntries(json(p.join(post,'checksums.json')),post);
 const plan=json(p.join(folder,'proof/sample.json'));C.verifyEntries(plan.inputs,p.join(folder,'recipe'));
 assert.equal(sha(p.join(folder,'index.html')),json(p.join(folder,'proof/capture.json')).html);
 assert(report.operational);assert(json(p.join(post,'play.json')).ok);
 console.log(JSON.stringify({hash,files:summary.checked,operational:report.operational,artGate:report.artGate,recipe:plan.inputs.length}));
}
module.exports={sample:L.sample,build,export:exportAction,measure,review,verify,deliver,audit};
