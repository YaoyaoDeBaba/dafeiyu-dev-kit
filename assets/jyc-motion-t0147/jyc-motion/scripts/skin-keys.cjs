'use strict';
const C=require('./core.cjs'),W=require('./wardrobe.cjs');
const {fs,p,id,json,sha,guard,record,full,root,verifyEntries,assert,fresh,copy,write}=C;
function validate(s,rig){
 assert.equal(s.schema,'jyc/key-pose-1','unexpected skin schema');
 const xy=q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite);
 const [begin,end]=s.range;assert(Number.isInteger(begin)&&Number.isInteger(end)&&begin>=0&&end<96&&begin<end&&rig.keys.includes(begin));
 assert.equal(Object.keys(s.samples).length,end-begin+1,'unmapped exposure');
 const used=new Set();
 for(let f=begin;f<=end;f++){
   const a=s.samples[f],v=s.views[a?.view];
   assert(v,'missing cut F'+f);
   const mask=s.poses?.[rig.production[f].pose]?.mask;
   assert(mask?.length===3&&mask.every(n=>Number.isFinite(n)&&n>0&&n<=800),'F'+f+' bad sword mask');
   const d=s.poses[rig.production[f].pose];
   if(d.bladeFrom!==undefined){
     assert(Number.isInteger(d.bladeFrom)&&rig.keys.includes(d.bladeFrom)&&rig.views[d.bladeFrom].handed===rig.production[f].channel&&d.bladeFrom!==rig.production[f].pose,'F'+f+' invalid original blade view');
     assert(Number.isFinite(d.bladeThickness)&&d.bladeThickness>.1&&d.bladeThickness<=1.5,'F'+f+' invalid blade thickness');
   }
   used.add(a.view);
   const side=rig.production[f].channel;
   assert(a.side===side,'F'+f+' hand mismatch');
   assert(v.pins['grip'+side]&&v.pieces.some(t=>t.id==='hand'+side),'F'+f+' missing holding fist');
   for(const slot of ['plateA','head','torso','mane','mantle','bootA','bootB'])assert(v.pieces.some(t=>t.id===slot),'F'+f+' missing slot '+slot);
   for(const k of ['x','y','scale',...Object.keys(a.turn)])assert(Number.isFinite(a[k]??a.turn[k]),'F'+f+' nonnumeric '+k);
   assert(a.scale>.1&&a.scale<2&&a.feet.length===2&&a.feet.every(xy),'F'+f+' bounds');
   assert(a.feet.every(([x,y])=>x>0&&x<rig.display[0]&&y>0&&y<rig.display[1]),'F'+f+' misplaced feet');
   assert(a.radius>0&&a.radius<90,'F'+f+' invalid grip radius');
   if(a.knee)assert(a.knee.length===2&&a.knee.every(xy),'F'+f+' knee adjustment');
   if(a.move)assert(Object.values(a.move).every(xy),'F'+f+' bone adjustment');
   if(a.steelBehind)assert(v.pieces.some(q=>q.id===a.steelBehind),'F'+f+' unknown sword depth');
   if(a.order)assert(v.pieces.every(p=>a.order.filter(x=>x===p.id).length===1),'F'+f+' layer order');
 }
 assert.equal(used.size,Object.keys(s.views).length);
 for(const [k,v]of Object.entries(s.views)){
   assert(/^skin\/[A-Za-z0-9_-]+\.png$/.test(v.file),'unexpected file '+k);
   assert(v.pieces.length>=10,'insufficient cuts '+k);
   const points=('belt neck chin eye head nape mantle mane apron skirt shoulderA elbowA wristA gripA shoulderB elbowB wristB gripB hipA kneeA ankleA soleA hipB kneeB ankleB soleB').split(' ');
   for(const n of points)assert(xy(v.pins?.[n]),'missing joint '+k+'/'+n);
   for(const h of ['A','B'])for(const pair of [['hip','knee'],['knee','ankle'],['elbow','wrist'],['wrist','grip']]){
     const [u,vv]=pair.map(n=>v.pins[n+h]);assert(Math.hypot(u[0]-vv[0],u[1]-vv[1])>1,'collapsed '+k+'/'+pair[0]+h);
   }
   assert(v.glow?.every(xy)&&Object.values(v.runes||{}).every(path=>path.length>=2&&path.every(xy)),'invalid effects '+k);
   const ids=new Set();
   for(const part of v.pieces){
     assert(!ids.has(part.id),'duplicate '+k+'/'+part.id);ids.add(part.id);
     assert(part.rects?.length>0,'empty rectangle list '+k);
     for(const r of part.rects){
       const [x,y,w,h]=r;
       assert(r.length===6&&r.every(Number.isInteger)&&x>=0&&y>=0&&w>0&&h>0&&x+w<=v.width&&y+h<=v.height,'bad cut '+k+'/'+part.id);
     }
   }
   for(const [n,r]of Object.entries(v.pins))assert(r.length===2&&r.every(Number.isFinite),'bad joint '+k+'/'+n);
 }
 return used.size;
}
function make(tag,cuts,project='poses'){
 const src=p.join(W.attack(),'rig'),P=guard(root,full('projects/'+id(project))),folder=guard(root,full('work/keycuts/'+id(cuts)));
 const report=verifyEntries(W.base.rows,src);
 const rig=json(p.join(src,'jyc-attack.json')),source=json(p.join(src,'attack-source.json'));
 W.validate(rig,source);
 const catalog=json(p.join(folder,'catalog.json')),performance=json(p.join(P,'performance.json'));
 const poses=json(p.join(P,'masks.json'));
 assert.equal(catalog.schema,'jyc/cuts-1');assert.equal(catalog.name,project);
 const keys=[...new Set(Object.values(performance.samples).map(t=>t.view))];
 const views={};for(const k of keys){
    id(k);const v=catalog.views[k];assert(v,'uncut '+k);
    assert.equal(v.paint,sha(guard(P,p.join(P,'paint',k+'.png'))),'changed source '+k);
    assert.equal(v.map,sha(guard(P,p.join(P,'maps',k+'.json'))),'changed paths '+k);
    assert.equal(v.sha256,sha(guard(folder,p.join(folder,k+'.png'))),'changed cut '+k);
    views[k]=v;
 }
 const skin={...performance,schema:'jyc/key-pose-1',name:'姜月初-龙铠',views,poses};
 const count=validate(skin,rig);
 const dir=fresh(W.batch(tag)),dest=p.join(dir,'rig');
 for(const row of W.base.rows)copy(p.join(src,row.path),p.join(dest,row.path));
 verifyEntries(W.base.rows,dest);
 for(const k of keys)copy(p.join(folder,k+'.png'),p.join(dest,views[k].file));
 write(p.join(dest,'skin.json'),skin);
 write(p.join(dir,'job.json'),{tag,recipe:project,source:W.attack(),proof:report,created:new Date().toISOString(),cuts:record(p.join(folder,'catalog.json')),input:record(p.join(P,'performance.json'))});
 W.pack(dir);
 console.log('key rig',tag,skin.range,count,'views',Object.values(views).reduce((n,v)=>n+v.pieces.length,0),'cuts');
}
function keytest(tag){
 const dir=W.batch(tag),src=p.join(dir,'rig'),rig=json(p.join(src,'jyc-attack.json')),source=json(p.join(src,'attack-source.json')),skin=json(p.join(src,'skin.json'));
 verifyEntries(W.base.rows,src);W.validate(rig,source);validate(skin,rig);
 assert.deepEqual(skin.range,[0,95],'test on the full attack');
 for(const v of Object.values(skin.views))assert.equal(sha(guard(src,p.join(src,v.file))),v.sha256);
 const rows=[];
 for(const [name,fn,expected]of [
   ['missing shoulder',(s)=>s.views.k24.pieces=s.views.k24.pieces.filter(v=>v.id!=='plateA'),/missing slot plateA/],
   ['missing wrist',(s)=>delete s.views.k14.pins.wristA,/missing joint k14\/wristA/],
   ['missing fist',(s)=>s.views.k58.pieces=s.views.k58.pieces.filter(v=>v.id!=='handA'),/missing holding fist/],
   ['unmapped time',(s)=>delete s.samples[44],/unmapped exposure/],
   ['wrong skin hand',(s)=>s.samples[10].side='B',/F10 hand mismatch/],
   ['wrong old hand',(s,r)=>r.production[82].channel='A',/F82 hand mismatch/],
   ['wrong hit',(s,r)=>r.production[70].hits=[],/F70 hit mismatch/],
   ['wrong blade count',(s,r)=>r.views[70].pieces=r.views[70].pieces.filter(x=>!x.id.startsWith('blade_')),/count sword/],
   ['broken foot',(s)=>s.samples[0].feet[0][1]=952,/misplaced feet/],
   ['collapsed leg',(s)=>s.views.k14.pins.kneeB=s.views.k14.pins.ankleB,/collapsed k14\/kneeB/],
   ['out of page',(s)=>s.views.k24.pieces[0].rects[0][0]=-7,/bad cut/],
   ['bad blade view',s=>s.poses[58].bladeFrom=-8,/invalid original blade view/],
   ['negative blade thickness',s=>{s.poses[69].bladeFrom=70;s.poses[69].bladeThickness=-1},/invalid blade thickness/],
   ['missing sword window',(s)=>delete s.poses[24],/bad sword mask/],
   ['invalid view file',(s)=>s.views.k00.file='../bad.png',/unexpected file/],
   ['path escape',()=>id('../new'),/invalid action/]
 ]){
   const s=structuredClone(skin),r=structuredClone(rig);
   assert.throws(()=>{fn(s,r);W.validate(r,source);validate(s,r)},e=>{
     if(!expected.test(e.message))return false;
     rows.push({name,observed:e.message.slice(0,120)});return true;
   },name+' should fail');
 }
 write(p.join(dir,'negative.json'),rows);console.log('negative tests',rows.length,'rejected as expected');
}
module.exports={make,validate,keytest};