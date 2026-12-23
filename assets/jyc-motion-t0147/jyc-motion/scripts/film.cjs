'use strict';
// A3 extensions for a measured 96-exposure action. Works only inside a fresh project.
// Never writes to the source film, the original R2 kit, a published plugin or a game folder.
const C=require('./core.cjs'),L=require('./layers.cjs'),W=require('./wardrobe.cjs'),D=require('./film-desk.cjs');
const {p,fs,assert,guard,root,id,sha,full,rel,read,json,copy,files,record,write,verifyEntries,fresh,mkdir,run,python,actionDir,call}=C;
const action='dragonfilm',script=n=>p.join(__dirname,n);
const VIDEO='8faa61b55f5fc26fb33673014a16fda2b22f88c72b05f18600ea948bb357a76e';
const POLE='85bb9dc770e9ac2f01f9c82fefe63146890f7b2a6eb755a702a743cae39d15b2';
const takeDir=t=>guard(root,full('work/film/'+id(t))),release=v=>guard(root,full('deliveries/dragonfilm/'+id(v)));
const kit=()=>guard(root,full('projects/dragonfilm'));
const rig=()=>guard(W.attack(),p.join(W.attack(),'rig'));
const art=dir=>guard(dir,p.join(dir,'方天画戟.png'));
const src=()=>guard(L.rawRoot(),p.resolve(L.rawRoot(),'动作视频','Attack.mp4'));
const source=require('./sprite-source.cjs');
function sprite(){
 const s=source.choose();
 return {source:'dafeiyu-sprite / sprite-t0143',provider:s,hashes:s.hashes,adapter:sha(script('film-matte.mjs'))}
}
const py=(name,...args)=>run(python(),['-B',name,...args],root,{stdio:'inherit'});
const entries=dir=>files(dir).map(f=>record(f,dir));
const port=r=>({path:r.path,bytes:r.bytes,sha256:r.sha256,sha8:r.sha8});
const usage=[
 'jyc-motion film | offline sampled attack, weapon sockets, no service calls',
 '  film check                       Verify installed sprite core or pinned snapshot, source, rig and dependencies',
 '  film sample <new-source>         Freeze recipe, read F00-95 plus the endpoint via dafeiyu-sprite / T0143',
 '  film build <source> <new-take>   Bake parts, tracks, runtime and offline viewer',
 '  film test <take>                 Offline interaction, capture 3 x 96, verify attachments and strands',
 '  film export <take>               Encode 3 clips, comparisons and evidence',
 '  film deliver <take> <new-label>  Stage a standalone review kit in deliveries/dragonfilm',
 '  film audit <label>               Verify every published file and reject unexpected additions',
 'Read references/film.md. All batches are local. Existing outputs are refused.'
].join('\n');
function verifyRig(){
 const d=rig();assert.equal(W.base.rows.length,82);
 const ok=verifyEntries(W.base.rows,d);
 assert.equal(files(d).length,82,'unexpected files in reference rig');
 W.validate(json(p.join(d,'jyc-attack.json')),json(p.join(d,'attack-source.json')));
 return ok.checked;
}
function originals(){
 const d=rig(),m=json(p.join(d,'jyc-attack.json')),s=json(p.join(d,'attack-source.json'));
 // Execute only the legacy player verified against the 82-file R2 baseline.
 verifyRig();
 const build=new Function(read(p.join(d,'player.js'))+';return buildAttack')();
 const e=build(m,s);
 return Array.from({length:96},(_,i)=>{
   const z=e.pose(i);assert.equal(z.e.hit,[24,46,58,70].indexOf(i)+1);
   assert.equal(z.e.channel,i<10||i>=82?'B':'A');
   return {f:i,b:z.b,e:z.e,fx:e.lightKey(z),view:z.view.f}
 });
}
function check(){
 assert.equal(sha(src()),VIDEO,'wrong original film');
 assert.equal(sha(art(kit())),POLE,'wrong halberd drawing');
 const ver=run(python(),['-B','-c','import PIL,sys,cv2,numpy;print(sys.version.split()[0],PIL.__version__,numpy.__version__,cv2.__version__);assert hasattr(cv2,"DISOpticalFlow_create");assert cv2.haveImageWriter(".webp")']).trim();
 assert(/\bzscale\b/.test(run('ffmpeg',['-hide_banner','-filters'])),'FFmpeg needs zscale for readback');
 assert(/\blibx264\b/.test(run('ffmpeg',['-hide_banner','-encoders'])),'FFmpeg needs libx264');
 for(const name of ['msyh.ttc','msyhbd.ttc','simkai.ttf','consolab.ttf'])assert(fs.existsSync(p.join(process.env.WINDIR||'C:/Windows','Fonts',name)),name+' not found');
 const versions={node:process.version,pythonPillowNumpyOpenCV:ver,ffmpeg:run('ffmpeg',['-version']).split('\n')[0],ffprobe:run('ffprobe',['-version']).split('\n')[0]};
 assert(['C:/Program Files (x86)','C:/Program Files'].some(d=>fs.existsSync(d+'/Microsoft/Edge/Application/msedge.exe')),'Edge required');
 const out={sprite:sprite(),verifiedRig:verifyRig(),source:record(src(),L.rawRoot()),halberd:record(art(kit()),kit()),versions};
 console.log('[sprite]',out.sprite.provider.mode,out.sprite.provider.version,out.sprite.provider.dir,'probe/decode -> prepareMatte -> keyFrame -> cleanFrame');
 console.log('verified',out.source.sha8,out.halberd.sha8,out.verifiedRig,ver);return out
}
function sample(b){
 id(b);const proof=check(),ctx=L.sample(action,b),plan=json(p.join(ctx.dir,'sample.json'));
 assert(plan.frames===96&&plan.start===0&&plan.endCheck===96&&plan.keys.length===96&&plan.source.sha256===VIDEO);
 assert.deepEqual(json(p.join(ctx.input,'sprite-source.json')).provider,proof.sprite.provider);
 write(p.join(ctx.dir,'film-inputs.json'),{...proof,reference:entries(p.join(ctx.input,'ref')).map(port),plan:record(p.join(ctx.dir,'sample.json'),ctx.dir)});
}
function frozen(b){
 const dir=actionDir(action,id(b)),seal=json(p.join(dir,'film-inputs.json'));
 verifyEntries([seal.plan],dir);
 const plan=json(p.join(dir,'sample.json')),recipe=guard(dir,p.join(dir,'recipe'));
 assert.equal(plan.videoMatte,'after-uncover','need a new S1 sample');
 assert.equal(plan.spriteSource.path,'sprite-source.json');verifyEntries([plan.spriteSource],p.join(dir,'input'));
 const stamp=json(p.join(dir,'input/sprite-source.json'));
 assert.deepEqual(stamp.provider,seal.sprite.provider,'different sprite provider');
 assert(stamp.rawSha===plan.rawSha&&stamp.sha256===VIDEO&&stamp.start===0&&stamp.count===97&&stamp.kind===plan.videoMatte,'sprite source mismatch');
 assert.equal(plan.source.sha256,VIDEO);assert.equal(sha(art(recipe)),POLE);
 verifyEntries(plan.inputs,recipe);assert.equal(files(recipe).length,plan.inputs.length);
 assert.equal(sha(guard(dir,p.join(dir,'input/source.rgba'))),plan.rawSha,'sample pixels changed');
 verifyEntries(seal.reference,guard(dir,p.join(dir,'input/ref')));
 assert.equal(seal.reference.length,96);
 return {dir,plan,recipe,seal}
}
function build(b,t){
 const dst=takeDir(t);assert(!fs.existsSync(dst),'take already exists');
 const {dir,plan,recipe,seal}=frozen(b);
 assert.deepEqual(seal.sprite,sprite(),'sprite changed since sample');
 const old=originals();
 fresh(dst);write(p.join(dst,'old.json'),JSON.stringify(old));
 py(p.join(recipe,'bake.py'),dir,dst,rig(),art(recipe),script('film-matte.mjs'));
 assert.deepEqual(json(p.join(dst,'matte/sprite.json')).provider,seal.sprite.provider,'sprite changed during build');
 D.desk(dst,dir);
 const m=json(p.join(dst,'rig/dragonfilm.json'));
 assert(m.frames===96&&m.fps===24&&m.keys.length===96);
 const lock={schema:'jyc/film-take-1',action,sourceBatch:b,source:plan.source,shaDecoded:plan.rawSha,
   sprite:seal.sprite,matte:port(record(p.join(dst,'matte/sprite.json'),dst)),recipe:plan.inputs.map(port),old:record(p.join(dst,'old.json'),dst),dependencies:seal.versions,baselineFiles:82,
   runtime:[...files(p.join(dst,'rig')),p.join(dst,'index.html'),p.join(dst,'desk.json')].map(f=>port(record(f,dst)))};
 write(p.join(dst,'build.json'),lock);verifyRig();console.log('built',dst)
}
function use(t){
 const d=takeDir(t),lock=json(guard(d,p.join(d,'build.json')));
 assert(lock.action===action&&lock.source.sha256===VIDEO&&lock.runtime.length===119);
 assert.deepEqual(lock.sprite,sprite());verifyEntries([...lock.runtime,lock.old,lock.matte],d);return {d,lock}
}
const hairFile=t=>guard(root,full('work/strands/'+id(t)+'.json'));
function verifyHair(t,d){
 const x=json(hairFile(t)).summary;
 assert(x.mode==='full'&&x.exposures===288&&x.rawSha256===json(p.join(d,'build.json')).shaDecoded);
 assert.equal(x.buildSha256,sha(p.join(d,'build.json')),'take/strand mismatch');
 for(const k of ['trajectory','sixRegions','fringe','creases','bracer','edge95','motion'])assert(x.criteria[k]===true,'strand '+k);
 assert(x.green===0&&x.worstWrist>=230);
}
function test(t){
 const {d,lock}=use(t);
 for(const f of ['review','exports','measure.json'])assert(!fs.existsSync(p.join(d,f)),'existing test output '+f);
 const src=frozen(lock.sourceBatch);
 const result=hairFile(t);assert(!fs.existsSync(result),'existing strands proof');
 const edge=(script,name)=>call('edge.mjs',script,rel(root,d),name);
 edge('film-test','review');
 edge('film-render','exports');
 py(script('film-audit.py'),d,src.dir);
 const report=json(p.join(d,'measure.json'));assert(report.pass);
 mkdir(p.dirname(result));
 py(script('film-strands.py'),p.join(src.dir,'input/source.rgba'),d,result);
 verifyHair(t,d);
 use(t);console.log('film tests complete. Inspect playback.json and review at full speed before approval.')
}
function encode(t){
 const {d,lock}=use(t);
 assert(json(p.join(d,'measure.json')).pass);verifyHair(t,d);
 const src=frozen(lock.sourceBatch);
 fresh(p.join(d,'media'));
 py(script('film-media.py'),d,src.dir);
 assert(json(p.join(d,'media','video-check.json')).pass)
}
function verifyRelease(v){
 const out=release(v),m=json(p.join(out,'manifest.json'));
 assert.equal(m.schema,'jyc/film-delivery-1');assert.equal(m.release,v);
 const result=verifyEntries(m.payload,out);
 assert.deepEqual(files(out).map(f=>rel(out,f)).sort(),[...m.payload.map(f=>f.path),'manifest.json'].sort(),'unexpected files');
 console.log('delivery verified',result.checked,'files plus manifest',out);
}
function deliver(t,v){
 const {d,lock}=use(t),m=json(p.join(d,'measure.json'));
 assert(m.pass&&json(p.join(d,'media','video-check.json')).pass);
 verifyHair(t,d);verifyRig();const out=fresh(release(v));
 const put=(src,dst=src)=>copy(guard(d,p.join(d,src)),p.join(out,dst));
 for(const r of lock.runtime)put(r.path);
 for(const n of ['build.json','measure.json','exports/inspect.json','review/controls.json','review/playback.json','contacts.csv','edges.csv','matte/sprite.json'])put(n,'proof/'+p.basename(n));
 for(const f of files(p.join(d,'review')).filter(f=>f.endsWith('.png')))put(rel(d,f),'proof/ui/'+p.basename(f));
 for(const f of files(p.join(d,'media'))){
   const n=rel(d,f);put(n,['.json','.csv'].includes(p.extname(n))?'proof/'+p.basename(n):n)
 }
 const sampled=frozen(lock.sourceBatch);copy(p.join(sampled.dir,'input/sprite-source.json'),p.join(out,'proof/sprite-source.json'));
 copy(p.join(actionDir(action,lock.sourceBatch),'sample.json'),p.join(out,'proof/sample.json'));
 copy(p.join(actionDir(action,lock.sourceBatch),'recipe','marks.tsv'),p.join(out,'proof/marks.tsv'));
 copy(p.join(__dirname,'../references/film-contacts.tsv'),p.join(out,'proof/film-contacts.tsv'));
 copy(p.join(__dirname,'../references/film-player.md'),p.join(out,'使用说明.md'));
 copy(hairFile(t),p.join(out,'proof/strands.json'));
 const payload=entries(out).map(port);
 write(p.join(out,'manifest.json'),{schema:'jyc/film-delivery-1',release:v,source:lock.source,basedOn:{legacy:'T0137-E',legacyRig:W.base.rows,halberd:POLE,recipe:lock.recipe,sprite:lock.sprite,replaces:'R3b (0787EE2B, preserved baseline for B motion and local detail comparison)'},payload});
 verifyRelease(v);
}
function main(op='help',...args){
 const names={check,sample,build,test,export:encode,deliver,audit:verifyRelease};
 if(['help','-h','--help'].includes(op))return console.log(usage);
 if(!Object.hasOwn(names,op)||args.filter(v=>v!==undefined).length!==names[op].length)throw Error(usage);
 return names[op](...args)
}
module.exports={main,originals,verifyRig,use,takeDir,release,frozen};
