'use strict';
// T0153 R3c-S1. Thin adapter to the published dafeiyu-sprite / T0143 implementation.
// Only approved, byte-identical modules are loaded. No interface to a live UI session.
const C=require('./core.cjs'),os=require('node:os');
const {p,fs,assert,sha,json,guard,root,write}=C;
const name='dsh-dev-kit-dafeiyu',sub='assets/sprite-t0143',local=p.resolve(__dirname,'../vendor',name);
const catalogHash='786975188e244d46710ea5e095b7d4ec211aa7bb587c36b75e58b00be2fffd4b';
const engineHash='ae975fff45be8eb16f9b8b80422d1c8bb7b24eb40f78c7a7f615751ef8dc69b5';
function choose(){
 const catalog=guard(local,p.join(local,'sha256.json'));
 assert.equal(sha(catalog),catalogHash,'sprite pin catalog changed');
 const hashes=json(catalog);
 const verify=d=>{
   for(const [file,sum] of Object.entries(hashes))assert.equal(sha(guard(d,p.join(d,file))),sum,'sprite hash '+file);
 };
 verify(local);assert.equal(C.files(local).length,7,'unexpected sprite snapshot files');
 const opt=process.env.JYC_SPRITE_ROOT?.trim();
 const info=(dir,mode,version)=>({dir,mode,version,hashes,engineHash,bridge:sha(__filename)});
 if(opt==='bundled')return info(local,'bundled','0.1.4');
 function plugin(dir){
   dir=fs.realpathSync(dir);
   const pkg=json(guard(dir,p.join(dir,'package.json')));
   assert.equal(pkg.name,name,'wrong sprite plugin name');verify(dir);
   const html=p.join(dir,'assets/sprite/sprite-tool.html');
   if(fs.existsSync(html))assert.equal(sha(guard(dir,html)),engineHash,'sprite page changed');
   return info(dir,'plugin',pkg.version);
 }
 if(opt){
   assert(p.isAbsolute(opt),'JYC_SPRITE_ROOT must be an absolute plugin root or bundled');
   return plugin(opt);
 }
 const home=p.resolve(process.env.DSH_HOME?.trim()||p.join(os.homedir(),'.dsh'));
 const embedded=p.resolve(__dirname,'../../../..');
 const choices=[embedded,p.join(home,'profiles/desktop/node_modules',name)];
 for(const dir of choices){
   if(!fs.existsSync(p.join(dir,sub,'lib/base.mjs')))continue;
   try{return plugin(dir)}catch(e){console.warn('[sprite] rejected '+dir+': '+e.message)}
 }
 console.warn('[sprite] no matching installed modules; using pinned dafeiyu-sprite snapshot');
 return info(local,'bundled','0.1.4');
}
function core(provider){
 const lib=p.join(provider.dir,sub);
 return {...require(p.join(lib,'lib/base.mjs')),...require(p.join(lib,'matte.mjs')),...require(p.join(lib,'cleanup.mjs'))};
}
function mode(recipe){
 if(recipe.fixture)return 'fixture';
 const c=recipe.config;
 if(c.id==='dragonfilm')return 'after-uncover';
 // Do not silently discard old recipe colour/FX settings or its custom refine hook.
 const m=c.videoMatte??(c.material||recipe.refine?'recipe':'sprite');
 assert(['sprite','recipe'].includes(m),'videoMatte must be sprite or recipe');
 assert(!(m==='sprite'&&recipe.refine),'move custom refine into a dedicated recipe before selecting sprite');
 return m;
}
// One real native-size linear decode. The final exposure is diagnostic only.
// This child keeps the public synchronous A3 API and streams raw bytes to a fresh file.
async function decode(job){
 const {src,dest,start,count,width,height,fps,hash,kind}=job;
 const provider=choose();assert.deepEqual(provider,job.provider,'sprite provider changed before decode');
 const api=core(provider),meta=api.probe(src);
 assert.equal(meta.sha256,hash,'sprite source hash');assert.equal(meta.width,width,'sprite width');assert.equal(meta.height,height,'sprite height');
 assert(Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(count)&&count>0&&start+count<=meta.n,'source must include the comparison endpoint');
 const pts=meta.pts.slice(start,start+count);
 if(fps!=null){
   assert(Number.isFinite(fps)&&fps>0&&Math.abs(meta.nominalFps-fps)<.1,'sprite fps mismatch');
   assert(pts.every((t,i)=>Math.abs((t-pts[0])*fps-i)<.5),'non-uniform timing: verify PTS before rigging');
 }
 const out=guard(root,p.join(dest,'source.rgba'));
 const fd=fs.openSync(out,'wx'),digest=C.crypto.createHash('sha256');
 let n=0;
 try{
   for await(const frame of api.decode(src,meta)){
     if(frame.index<start||frame.index>=start+count)continue;
     assert(frame.index===start+n&&frame.pts===pts[n]&&frame.rgba.length===width*height*4,'sprite frame mismatch');
     fs.writeFileSync(fd,frame.rgba);digest.update(frame.rgba);n++;
   }
 }finally{fs.closeSync(fd)}
 assert.equal(n,count,'incomplete sprite decode');assert.equal(sha(src),hash,'video changed while sampling');
 const rawSha=digest.digest('hex');
 const trace={schema:'jyc/sprite-source-1',provider,kind,space:'frame',width,height,start,count,pts,rawSha,sha256:hash,rate:meta.rate,nominalFps:meta.nominalFps,sourceFrames:meta.n,codec:meta.codec};
 write(p.join(dest,'sprite-source.json'),trace);
}
function sample(src,dest,cfg,start,count,kind){
 const provider=choose();
 const job={src,dest,start,count,width:cfg.width,height:cfg.height,fps:cfg.fps,hash:cfg.sha256.toLowerCase(),kind,provider};
 C.call('sprite-source.cjs',JSON.stringify(job));
 const file=p.join(dest,'sprite-source.json'),s=json(file);
 assert.deepEqual(s.provider,provider);
 console.log('[sprite]',provider.mode,provider.version,'probe + decode',s.count,'frames, first',s.start,'space=frame, matte='+kind);
 return s;
}
// Same plugin sequence for ordinary video and after dragonfilm's weapon removal.
// Estimate on untouched source frames. Never apply the key twice or trim/recenter.
function prepare(provider,refs,getFrame){
 const api=core(provider),matte=api.prepareMatte(refs,{edge:'natural'});
 const state=api.prepareCleanup(refs,matte,{ground:'auto',watermark:false});
 const count=refs.length,ring=new Map();
 function get(i){
   if(!ring.has(i)){const f=getFrame(i);ring.set(i,{f,k:api.keyFrame(f,matte)})}
   return ring.get(i);
 }
 return {matte,state,clean(i){
   const {f,k}=get(i),near=[i-1,i+1].filter(x=>x>=0&&x<count).map(x=>get(x).k);
   const result=api.cleanFrame(k,f,state,matte,near);ring.delete(i-1);
   assert.equal(result.report.leak,0,'T0143 spill at frame '+i);
   return result;
 }};
}
function cache(ctx,s){
 const {input,cfg:{width,height,frames}}=ctx,bytes=width*height*4;
 assert(bytes*frames<=1500*1024*1024,'T0143: use a shorter lossless segment (over 1500 MiB)');
 const provider=choose();assert.deepEqual(s.provider,provider);
 const file=p.join(input,'source.rgba'),fd=fs.openSync(file,'r'),refs=[];
 try{
   for(let i=0;i<frames;i++){
     const rgba=Buffer.allocUnsafe(bytes);
     assert.equal(fs.readSync(fd,rgba,0,bytes,bytes*i),bytes);
     refs.push({index:i,pts:s.pts[i],width,height,rgba});
   }
 }finally{fs.closeSync(fd)}
 const {matte,state,clean}=prepare(provider,refs,i=>refs[i]);
 const report={space:'frame',source:s.rawSha,plate:matte.info,cleanup:state.info,frames:[]};
 const dest=C.fresh(p.join(input,'sprite'));
 for(let f=0;f<frames;f++){
   const result=clean(f),buf=Buffer.from(result.rgba.buffer,result.rgba.byteOffset,result.rgba.byteLength);
   assert.equal(buf.length,bytes);assert(result.report.post>0,'empty sprite frame '+f);
   const path=p.join(dest,f+'.rgba');write(path,buf);
   report.frames.push({...result.report,rgba:sha(path)});
 }
 const log=p.join(dest,'sprite.json');write(log,report);
 return sha(log);
}
function keyed(ctx,f){
 const {input,dir,cfg}=ctx;
 if(!ctx.spriteReport){
   const plan=json(p.join(dir,'sample.json')),log=guard(dir,p.join(input,'sprite/sprite.json'));
   assert.equal(sha(log),plan.spriteMatte,'sprite matte metadata changed');
   const report=json(log);assert.equal(report.source,plan.rawSha);assert.equal(report.frames.length,cfg.frames);
   ctx.spriteReport=report;
 }
 const stat=ctx.spriteReport.frames[f],data=fs.readFileSync(guard(dir,p.join(input,'sprite',f+'.rgba')));
 assert.equal(C.crypto.createHash('sha256').update(data).digest('hex'),stat.rgba,'sprite frame changed '+f);
 assert.equal(data.length,cfg.width*cfg.height*4);
 return {data,stats:stat};
}
if(require.main===module)decode(JSON.parse(process.argv[2])).catch(e=>{console.error(e);process.exitCode=1});
module.exports={choose,mode,sample,prepare,cache,keyed};
