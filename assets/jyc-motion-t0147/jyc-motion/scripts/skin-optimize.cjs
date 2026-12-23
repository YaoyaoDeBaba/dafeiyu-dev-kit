'use strict';
// A3's existing reversible codec treats both page sets as rectangle atlases.
// Do not encode the already-authored effect textures or change the action data.
const C=require('./core.cjs'),W=require('./wardrobe.cjs');
const {p,fs,assert,sha,read,copy,json,files,fresh,guard,record,write,run,python,verifyEntries}=C;
const size=dir=>files(dir).reduce((a,v)=>a+fs.statSync(v).size,0);
module.exports=function optimize(dir,pack,reuse){
 const py=python(),script=p.join(__dirname,'codec.py');
 const src=p.join(dir,'rig'),out=fresh(p.join(dir,'post'));
 verifyEntries(W.base.rows,src);
 const report={codec:record(script),components:{},sizes:{}};
 const components=[['pose','jyc-attack.json'],['plates','skin.json']];
 for(const [name,file] of components){
   const cfg=json(p.join(src,file)),dest=fresh(p.join(out,'codec',name));
   const job=p.join(dest,'job.json');
   write(job,{base:dir,dest,file,series:[]});
   const prior=reuse&&W.batch(reuse),items=[file,...Object.values(cfg.views).map(v=>v.file)];
   const compatible=prior&&items.every(entry=>{const f=guard(prior,p.join(prior,'rig',entry));return fs.existsSync(f)&&sha(f)===sha(guard(src,p.join(src,entry))) });
   if(compatible){
     // Cache only if every page and model hash matches, then re-verify the inverse.
     const previous=prior,old=guard(previous,p.join(previous,'post/codec',name));
     for(const entry of items){
       assert.equal(sha(guard(src,p.join(src,entry))),sha(guard(previous,p.join(previous,'rig',entry))),'stale cache '+entry);
     }
     const proof=json(p.join(previous,'post/summary.json'));
     assert.equal(proof.codec.sha256,sha(script));
     C.verifyEntries(proof.components[name].cache,old);
     for(const row of proof.components[name].cache)copy(p.join(old,row.path),p.join(dest,row.path));
   }else run(py,[script,'pack',job],C.root,{stdio:'inherit'});
   const info=json(p.join(dest,'codec.json')),n=Object.keys(cfg.views).length;
   assert.equal(info.directVerified,n);assert.equal(info.inverseVerified,n);assert.equal(info.maxChannelDifference,0);
   const cache=files(dest).filter(f=>f!==job).map(f=>{const {path,bytes,sha256}=record(f,dest);return {path,bytes,sha256}});
   report.components[name]={cache,cacheBatch:compatible?reuse:null,pages:n,parts:info.parts,reused:info.reused,exact:info.exact,atlas:info.atlas,verified:[info.directVerified,info.inverseVerified]};
   run(py,[script,'restore',dest,p.join(dest,'restored')],C.root,{stdio:'inherit'});
 }
 for(const name of ['plain','shared']){
   const dst=fresh(p.join(out,name)),d=p.join(dst,'rig');
   for(const row of W.base.rows){
     const n=row.path;if(n==='jyc-attack.json'||n.startsWith('atlas/'))continue;
     copy(p.join(src,n),p.join(d,n));
   }
   for(const [key,file] of components){
     const from=p.join(out,'codec',key,name);
     for(const f of files(from))copy(f,p.join(d,p.relative(from,f)));
     const model=json(p.join(d,file));for(const v of Object.values(model.views))assert(fs.existsSync(guard(d,p.join(d,v.file))));
   }
   pack(dst);
   report.sizes[name]={html:fs.statSync(p.join(dst,'index.html')).size,rig:size(d),all:size(dst)};
 }
 report.sizes.source={html:fs.statSync(p.join(dir,'index.html')).size,rig:size(src)};
 report.preferred=report.sizes.plain.all<=report.sizes.shared.all?'plain':'shared';
 write(p.join(out,'summary.json'),report);
 console.log('storage',report.sizes,'preferred',report.preferred);
};