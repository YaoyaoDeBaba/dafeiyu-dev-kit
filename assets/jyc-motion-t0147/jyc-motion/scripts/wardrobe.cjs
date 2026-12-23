'use strict';
const C=require('./core.cjs'),D=require('./skin-desk.cjs');
const {p,fs,guard,id,read,json,copy,root,full,write,sha,record,files,assert,fresh,verifyEntries,call}=C;
const base=json(p.join(__dirname,'../assets/wardrobe/baseline.json'));
const attack=()=>p.resolve(process.env.JYC_ATTACK||full('examples/attack/original'));
const batch=tag=>guard(root,full('work/wardrobe/'+id(tag)));
function validate(rig,source,skin){
 assert.equal(rig.frames,96);assert.equal(rig.fps,24);assert.equal(source.bones.length,65);
 assert.equal(rig.production.length,96);assert.equal(rig.keys.length,70);
 assert.deepEqual(rig.keys,Object.values(rig.views).map(v=>v.f));assert.deepEqual(rig.display,[1240,952,64,102]);
 let fx=0;
 for(let f=0;f<96;f++){
  const a=rig.production[f],b=source.events[f],hand=f<10||f>=82?'B':'A';
  const hits=[24,46,58,70].indexOf(f)+1;
  assert(a.f===f&&b.f===f&&a.channel===hand&&b.channel===hand&&rig.views[a.pose]?.handed===hand,'F'+f+' hand mismatch');
  assert.deepEqual(a.hits,hits?[hits]:[],'F'+f+' hit mismatch');assert.deepEqual(a.hits,b.hits,'F'+f+' hit source');
  assert.equal(rig.views[a.pose].pieces.filter(x=>x.id.startsWith('blade_')).length,1,'F'+f+' count sword');
  if(b.slots.fire_arc?.attachment||b.slots.fire_sweep?.attachment)fx++;
 }
 assert.equal(fx,25,'unexpected effect count');
 if(!skin)return;
 assert.equal(skin.schema,'jyc/wardrobe-skin-1');assert.deepEqual(skin.keys,rig.keys);
 for(const name of skin.required){
  const q=skin.items[name];assert(q,'missing part '+name);
  const page=skin.views[q.page],r=q.rect;
  assert(page&&r?.length===4&&r.every(Number.isInteger)&&r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=page.width&&r[1]+r[3]<=page.height,'invalid region '+name);
 }
 for(const k of rig.keys){
   const row=skin.poses[k];assert(row&&row.f===k,'missing view F'+k);
   for(const a of ['head','torso','pauldronA','pauldronB','belt','bracerA','bracerB','shinA','shinB']){
     assert(skin.items[row.slots?.[a]],'F'+k+' missing slot '+a)
   }
 }
}
function build(tag,recipe='default'){
 const src=p.join(attack(),'rig');
 const proof=verifyEntries(base.rows,src);
 const rig=json(p.join(src,'jyc-attack.json')),source=json(p.join(src,'attack-source.json'));
 validate(rig,source);
 const dir=fresh(batch(tag)),dest=p.join(dir,'rig');
 for(const r of base.rows)copy(p.join(src,r.path),p.join(dest,r.path));
 verifyEntries(base.rows,dest);
 let input=null;
 if(recipe!=='default'){
   const folder=guard(root,full('projects/'+id(recipe))),spec=json(p.join(folder,'skin.json'));
   validate(rig,source,spec);
   input=record(p.join(folder,'skin.json'));
   for(const [k,v] of Object.entries(spec.views)){
     assert(/^skin\/[A-Za-z0-9_-]+\.png$/.test(v.file),'unexpected atlas file '+k);
     const f=guard(folder,p.join(folder,v.file));assert.equal(sha(f),v.sha256,'changed plate '+k);
     copy(f,p.join(dest,v.file));
   }
   copy(p.join(folder,'skin.json'),p.join(dest,'skin.json'));
 }
 const info={tag,source:attack(),proof,input,recipe,created:new Date().toISOString()};
 write(p.join(dir,'job.json'),info);
 pack(dir);console.log('built',tag,recipe,proof.checked,'base files');
}
function pack(dir){
 const {html,engine,desk}=D.compile(p.join(dir,'rig'));
 write(p.join(dir,'index.html'),html);
 write(p.join(dir,'rig/wardrobe-player.js'),engine);
 write(p.join(dir,'viewer.json'),desk);
}
function test(tag){
 const dir=batch(tag),rig=json(p.join(dir,'rig/jyc-attack.json')),src=json(p.join(dir,'rig/attack-source.json')),skin=json(p.join(dir,'rig/skin.json'));
 const tests=[];
 for(const [name,mutate,expected] of [
   ['no shoulder',(r,s)=>delete s.poses[24].slots.pauldronA,/F24 missing slot pauldronA/],
   ['wrong hand',r=>r.production[10].channel='B',/F10 hand mismatch/],
   ['missing hit',r=>r.production[70].hits=[],/F70 hit mismatch/],
   ['bad rectangle',(r,s)=>s.items[s.required[0]].rect[0]=-1,/invalid region/],
   ['outside path',()=>id('../escape'),/invalid action/]]){
   const r=structuredClone(rig),s=structuredClone(skin);
   assert.throws(()=>{mutate(r,s);validate(r,src,s)},e=>{tests.push({name,observed:e.message.slice(0,90)});return expected.test(e.message)});
 }
 write(p.join(dir,'negative.json'),tests);console.log('expected rejects',tests);
}
function main(cmd,tag,arg,extra){
 if(!cmd||cmd==='help')return console.log([
  'skin fork <new-project> [poses]              copy editable pose recipe safely',
  'skin cut <new-cut> poses [verified-cut-cache]      render movable attachments',
  'skin keys <new-tag> <cut> poses                 package the score and review desk',
  'skin reel <tag> [look|quick|main|plain|shared]  capture the rendered rig',
  'skin keytest <tag>                            negative tests for the example',
  'skin audit <tag> <original-tag>             verify full reel against original',
  'skin media <tag> projects/poses/boards          H.264 previews from main PNGs',
  'skin capture <tag> desk[-plain|-shared]         test A3 interaction and sizes',
  'skin optimize <tag> [verified-tag-cache]        reversible A3 atlas codec',
  'skin build <new-tag> default                    original-only baseline',
  'skin capture <tag> base                        re-render all original frames',
  'skin verify <tag>                             check reel, desk, atlas and preview',
  'skin export <tag> <new-id>                   save verified offline results',
  'skin check <export-id>                       verify offline files against index',
  'For input layout, audit and rollback see references/wardrobe.md.'
 ].join('\n'));
 if(['fork','verify','export','check'].includes(cmd))return require('./skin-export.cjs')[cmd==='export'?'save':cmd](tag,arg);
 if(cmd==='keytest')return require('./skin-keys.cjs').keytest(tag);
 if(cmd==='keys')return require('./skin-keys.cjs').make(tag,arg,extra);
 if(cmd==='audit')return require('./skin-audit.cjs')(tag,arg);
 if(cmd==='media')return require('./skin-media.cjs')(tag,arg,extra);
 if(cmd==='reel')return call('edge.mjs','skin-reel',id(tag),id(arg||'main'),'--uncached');
 if(cmd==='cut')return call('edge.mjs','skin-cut',id(tag),id(arg),...(extra?[id(extra)]:[]),'--uncached');
 if(cmd==='build')return build(tag,arg);
 if(cmd==='test')return test(tag);
 if(cmd==='capture')return call('edge.mjs','skin-proof',id(tag),id(arg||'full'),'--uncached');
 if(cmd==='optimize')return require('./skin-optimize.cjs')(batch(tag),pack,arg);
 throw Error('unknown skin command '+cmd);
}
module.exports={main,batch,validate,pack,base,attack};