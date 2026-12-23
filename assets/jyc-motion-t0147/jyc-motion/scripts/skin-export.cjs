'use strict';
const C=require('./core.cjs'),W=require('./wardrobe.cjs'),D=require('./skin-desk.cjs');
const {p,fs,id,write,json,sha,full,fresh,copy,assert,files,root,rel,record,guard,verifyEntries}=C;
const row=(path,base)=>{const {bytes,sha256,sha8}=record(p.join(base,path));return {path,bytes,sha256,sha8}};
const walk=(base,list)=>list.map(f=>row(rel(base,f),base));
const exportDir=tag=>guard(root,full('work/skin-exports/'+id(tag)));
const checkHash=(f,hash)=>assert.equal(sha(f),hash,'missing or changed '+f);
function fork(name,source='poses'){
 const src=guard(root,full('projects/'+id(source)));
 const all=files(src);
 for(const item of ['maps','paint','motion.cjs','masks.json','performance.json'])assert(fs.existsSync(p.join(src,item)),item);
 const dst=fresh(full('projects/'+id(name)));
 for(const f of all)copy(f,p.join(dst,rel(src,f)));
 verifyEntries(walk(src,all),dst);
 console.log('copied',all.length,'files to',dst);
}
function assess(tag){
 const d=W.batch(tag),post=p.join(d,'post'),proof=p.join(d,'proof'),dir=p.join(d,'rig');
 const a=json(p.join(d,'audit.json')),job=json(p.join(d,'job.json')),opt=json(p.join(post,'summary.json'));
 assert(a.ok&&a.tag===tag&&a.frames===96&&a.views===opt.components.plates.pages&&a.originalKeys===opt.components.pose.pages,'missing full audit');
 assert.equal(a.lightPages.length,9);assert(a.wrap.frame96Equals0);
 verifyEntries(W.base.rows,dir);
 checkHash(p.join(proof,'main/frames.json'),a.sources.main.sha256);
 checkHash(p.join(W.batch(a.orig),'proof/base/frames.json'),a.sources.base.sha256);
 checkHash(p.join(dir,'skin.json'),a.sources.skin.sha256);
 const cuts=guard(root,full(job.cuts.path)),source=guard(root,full(job.input.path)),project=p.dirname(source);
 checkHash(cuts,job.cuts.sha256);checkHash(source,job.input.sha256);
 const skin=json(p.join(dir,'skin.json')),rig=json(p.join(dir,'jyc-attack.json'));
 assert.deepEqual(json(p.join(project,'masks.json')),skin.poses,'sword masks changed');
 for(const [k,v]of Object.entries(skin.views)){
   checkHash(guard(dir,p.join(dir,v.file)),v.sha256);
   checkHash(guard(project,p.join(project,'paint',id(k)+'.png')),v.paint);
   checkHash(guard(project,p.join(project,'maps',id(k)+'.json')),v.map);
 }
 W.validate(rig,json(p.join(dir,'attack-source.json')));require('./skin-keys.cjs').validate(skin,rig);
 const negative=json(p.join(d,'negative.json'));assert(negative.length>=16&&negative.every(x=>x.observed));
 checkHash(p.join(__dirname,'codec.py'),opt.codec.sha256);
 const sizes={},codecs={};
 for(const [k,v]of Object.entries(opt.components)){
   const slot=p.join(post,'codec',id(k)),c=json(p.join(slot,'codec.json'));
   verifyEntries(v.cache,slot);
   assert.equal(c.maxChannelDifference,0);assert.deepEqual(v.verified,[v.pages,v.pages]);
   assert(v.pages===c.inverseVerified&&v.pages===c.directVerified);
   codecs[k]={pages:v.pages,parts:v.parts,reused:v.reused,verified:v.verified,maxChannelDifference:c.maxChannelDifference};
 }
 assert.equal(Object.keys(codecs).length,2);
 const main=json(p.join(proof,'main/frames.json'));
 const versions={};
 for(const mode of ['main','plain','shared']){
   const from=mode==='main'?d:p.join(post,mode),page=p.join(from,'index.html');
   const v=json(p.join(proof,mode,'frames.json')),desk=p.join(proof,mode==='main'?'desk':'desk-'+mode),ui=json(p.join(desk,'interaction.json'));
   checkHash(page,ui.page.sha256);assert.equal(ui.page.sha256,v.page.sha256);
   assert(ui.ok&&!ui.network.length&&!ui.errors.length&&ui.layouts.length>=9&&ui.checks.length>=52);
   for(const q of ui.layouts){
     const path=p.join(desk,id(q.name)+'.png');assert.equal(record(path).sha8,q.sha8);
     assert.equal(q.clipped.length,0);
   }
   assert(!v.summary.network.length&&!v.summary.errors.length&&v.summary.wrap);
   assert.equal(v.rows.length,97);
   assert(v.rows.every((r,i)=>r.f===i&&r.matteHash===main.rows[i].matteHash),'codec rendered differences');
   const src=p.join(from,'rig'),built=D.compile(src);
   assert(C.read(page)===built.html&&C.read(p.join(src,'wardrobe-player.js'))===built.engine,'viewer or runtime is stale');
   assert.deepEqual(json(p.join(from,'viewer.json')),built.desk);
   if(mode!=='main'){
     const len=files(from).reduce((n,f)=>n+fs.statSync(f).size,0);assert.equal(len,opt.sizes[mode].all);
     sizes[mode]=len;
   }
   versions[mode]={html:row('index.html',from),samples:v.rows.length,checks:ui.checks.length,layouts:ui.layouts.length,drawsPerSecond:ui.timing.rate,distinct:ui.timing.distinct};
 }
 const best=sizes.plain<=sizes.shared?'plain':'shared';
 assert.equal(best,opt.preferred);
 const media=json(p.join(d,'media/media.json'));
 const movies={};
 for(const [k,n]of Object.entries({cycle:96,attack:288,slow:384,compare:480})){
   const t=media.outputs[k];checkHash(p.join(d,'media',k+'.mp4'),t.sha256);
   assert.equal(+t.nb_read_frames,n);assert.equal(t.r_frame_rate,'24/1');
   movies[k]={bytes:t.bytes,sha256:t.sha256,frames:n,seconds:+t.duration,width:t.width,height:t.height};
 }
 return {schema:'jyc/skin-check-1',tag,ok:true,original:a.orig,preferred:best,sizes:opt.sizes,versions,codecs,negative:negative.length,movies};
}
function verify(tag){
 const result=assess(tag);
 console.log('OK',tag,result.preferred,JSON.stringify(result.versions[result.preferred]),'rejected',result.negative);
 return result;
}
function save(tag,version){
 const report=verify(tag),dir=W.batch(tag),from=p.join(dir,'post',report.preferred),dst=fresh(exportDir(version));
 for(const f of files(from))copy(f,p.join(dst,rel(from,f)));
 for(const k of Object.keys(report.movies))copy(p.join(dir,'media',k+'.mp4'),p.join(dst,k+'.mp4'));
 const sourceRel=['audit.json','negative.json','media/media.json','post/summary.json','proof/main/geometry.json'];
 for(const m of ['main','plain','shared'])sourceRel.push('proof/'+m+'/frames.json');
 for(const path of sourceRel)copy(p.join(dir,path),p.join(dst,'checks',path));
 for(const pair of ['desk','desk-plain','desk-shared']){
    const d=p.join(dir,'proof',pair);
    for(const f of files(d))copy(f,p.join(dst,'checks/proof',pair,rel(d,f)));
 }
 for(const f of ['frames.json','geometry.json'])copy(p.join(W.batch(report.original),'proof/base',f),p.join(dst,'checks/proof/base',f));
 write(p.join(dst,'report.json'),report);
 const index={schema:'jyc/skin-release-1',id:id(version),tag,basedOn:{id:W.base.id,rows:W.base.rows},files:walk(dst,files(dst))};
 write(p.join(dst,'manifest.json'),index);check(version);
}
function check(name){
 const dest=exportDir(name),m=json(p.join(dest,'manifest.json'));
 assert.equal(m.schema,'jyc/skin-release-1');assert.equal(m.id,name);assert.deepEqual(m.basedOn.rows,W.base.rows);
 assert.equal(m.files.length+1,files(dest).length);assert.equal(m.files.length,new Set(m.files.map(f=>f.path)).size);
 verifyEntries(m.files,dest);console.log('export OK',name,m.files.length,record(p.join(dest,'manifest.json')).sha8);
}
module.exports={fork,verify,save,check};