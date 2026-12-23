'use strict';
// T-0137-E stage coordinates, frame events and contact targets. A silhouette
// against the DEFAULT body would penalize the intended new hair and clothing.
const C=require('./core.cjs'),W=require('./wardrobe.cjs'),K=require('./skin-keys.cjs');
const {p,fs,sha,assert,json,write,run,verifyEntries,record,guard}=C;
const frame=f=>'F'+String(f).padStart(2,'0')+'.png';
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],length=a=>Math.hypot(...a);
const dist=(a,b)=>length(sub(a,b));
const near=(v,w,msg)=>assert(dist(v,w)<1e-6,msg);
const stats=x=>({min:Math.min(...x),mean:x.reduce((a,b)=>a+b,0)/x.length,max:Math.max(...x)});
function seam(path,r){
 const alpha=f=>run('ffmpeg',['-v','error','-i',p.join(path,'matte',frame(f)),'-vf','alphaextract','-pix_fmt','gray','-f','rawvideo','-'],C.root,{encoding:null});
 const a=alpha(95),b=alpha(0);assert.equal(a.length,1240*952);assert.equal(a.length,b.length);
 let u=0,i=0;
 for(let k=0;k<a.length;k++){const A=a[k]>=128,B=b[k]>=128;if(A||B)u++;if(A&&B)i++}
 const s={};for(const key of ['chin','eye','belt','gripB','tip','soleA','soleB'])s[key]=dist(r[95].joints[key],r[0].joints[key]);
 return {from:95,to:0,alpha128:{intersection:i,union:u,iou:i/u},distancePx:s,frame96Equals0:r[0].matteHash===r[96].matteHash};
}
module.exports=function audit(tag,orig){
 const dir=W.batch(tag),base=W.batch(orig),rigdir=p.join(dir,'rig');
 const ref=p.join(base,'proof/base'),main=p.join(dir,'proof/main');
 const baseline=json(p.join(ref,'frames.json')),proof=json(p.join(main,'frames.json'));
 const rig=json(p.join(rigdir,'jyc-attack.json')),skin=json(p.join(rigdir,'skin.json'));
 const old=baseline.rows,r=proof.rows,m=proof.summary;
 const reference=process.env.JYC_REFERENCE||[p.join(W.attack(),'work/matte'),C.full('examples/attack/frames/work/matte')].find(t=>fs.existsSync(p.join(t,frame(0))));
 assert(reference,'reference matte missing');assert.equal(r.length,97);assert.equal(old.length,97);
 const files=verifyEntries(W.base.rows,p.join(W.attack(),'rig')).checked;
 for(const d of [base,dir])verifyEntries(W.base.rows,p.join(d,'rig'));
 W.validate(rig,json(p.join(rigdir,'attack-source.json')));
 const views=K.validate(skin,rig);
 for(const [key,v]of Object.entries(skin.views))assert.equal(v.sha256,sha(guard(rigdir,p.join(rigdir,v.file))),key+' texture');
 assert.equal(proof.page.sha256,sha(p.join(dir,'index.html')),'stale page');
 assert.equal(baseline.page.sha256,sha(p.join(base,'index.html')),'stale reference');
 assert(!m.network.length&&!m.errors.length&&!m.clipped.length);
 assert.equal(m.defaultMatches,97);assert(m.wrap);assert.equal(m.single,96);
 const [w,h,x0,y0]=rig.display,active=[],change=[],hits=[],switches=[],movement=[],lightPages=new Set();
 let probes=[],boots=[],margins=[],vectors=[],motions=[],support=0,marks=0;
 for(let f=0;f<97;f++){
   const q=r[f],b=old[f],label='F'+f+' ',shot=frame(f),side=q.e.channel;
   assert.equal(q.f,f);assert.equal(b.f,f);assert.equal(q.key,b.pose);assert.deepEqual(q.e,b.e,label+'timing');
   assert.deepEqual(q.light,b.light,label+'light');assert.equal(q.blades,1);assert.equal(q.mount.side,side);
   assert.equal(b.frameHash,sha(p.join(reference,shot)),label+'original');
   assert.equal(b.frameHash,sha(p.join(ref,'matte',shot)));assert.equal(q.defaultHash,b.frameHash);
   for(const out of ['default','render','matte','body','bones','sword','sourceSword']){
     assert.equal(q[out+'Hash'],sha(p.join(main,out,shot)),label+out);
   }
   const grip=q.mount.grip;
   near(grip,q.joints['grip'+side],label+'fist');
   near(sub(sub(grip,[x0,y0]),q.offset),b.points.grip,label+'mount');
   for(const k of ['tip','pommel','hilt']){
     const error=dist(sub(q.joints[k],grip),sub(b.points[k],b.points.grip));
     assert(error<1e-6,label+k);vectors.push(error)
   }
   motions.push(length(q.offset));
   assert(q.weapon.atGrip&&q.weapon.clearance<=q.mount.radius+1,label+'weapon disconnected');
   assert(q.swordAudit.both>0&&q.swordAudit.parts.filter(s=>s.startsWith('blade_')).length===1,label+'weapon pixels');
   assert(!q.edges&&!q.body.edges&&!q.weapon.edges,label+'cropped');
   const [x,y,X,Y]=q.bounds;margins.push(Math.min(x,y,w-1-X,h-1-Y));
   for(const [k,v]of Object.entries(q.probes)){assert(v<=.5,label+'body gap '+k);probes.push(v)}
   assert.equal(q.ground.length,2);
   for(const {y,error}of q.ground){assert(Number.isFinite(y)&&Math.abs(error)<=1,label+'boot edge');boots.push(Math.abs(error))}
   assert(q.ground[0].y===870||q.ground[1].y===861,label+'both airborne');
   assert(q.islands.main>0&&!q.islands.other.some(x=>x[0]>100),label+'disconnected piece');
   if(f>0){
     const prev=r[f-1],steps=['soleA','soleB'].map(k=>dist(q.joints[k],prev.joints[k]));
     assert(Math.min(...steps)<1e-6,label+'both feet sliding');support++;
     if(prev.view!==q.view)switches.push(f);
     if(q.e.channel!==prev.e.channel)change.push(f);
     movement.push({to:f%96,feet:steps,grip:dist(grip,prev.mount.grip),oldGrip:dist(b.points.grip,old[f-1].points.grip),tip:dist(q.joints.tip,prev.joints.tip),oldTip:dist(b.points.tip,old[f-1].points.tip),eye:dist(q.joints.eye,prev.joints.eye),belt:dist(q.joints.belt,prev.joints.belt)});
   }
   if(f<96){
     if(q.e.hit)hits.push(f);
     if(q.light){active.push(f);lightPages.add(q.light.id)}
     marks+=q.islands.other.length;
   }
 }
 assert.deepEqual(change,[10,82]);assert.deepEqual(hits,[24,46,58,70]);assert.equal(active.length,25);
 const geo=json(p.join(main,'geometry.json')),ctrl=m.controls;
 assert.deepEqual(geo.summary,m.checks);assert.equal(geo.rows.length,3073);
 assert(geo.rows.every((a,i)=>a[0]===i/32&&a[1]>0&&a[2]<1e-6&&a[3]>0&&a[4]<1e-6),'subframe transform');
 assert(ctrl.armPixels>0&&ctrl.hiddenPixels>0&&ctrl.gripDisplacement>1&&ctrl.headDisplacement<1e-6&&ctrl.bootDisplacement<1e-6&&ctrl.resetPixels===0);
 const wrap=seam(main,r);assert(wrap.frame96Equals0);
 for(const name of ['render','default','sword','body'])assert.equal(r[0][name+'Hash'],r[96][name+'Hash'],name+' wrap');
 const report={schema:'jyc/skin-audit-1',tag,orig,utc:new Date().toISOString(),ok:true,
   sources:{main:record(p.join(main,'frames.json')),base:record(p.join(ref,'frames.json')),skin:record(p.join(rigdir,'skin.json'))},
   frames:96,wrap,defaultMatches:m.defaultMatches,files,views,parts:Object.values(skin.views).reduce((n,v)=>n+v.pieces.length,0),
   fps:rig.fps,originalKeys:rig.keys.length,hand:change,hits,active,lightPages:[...lightPages],switches,controls:ctrl,geometry:geo.summary,
   ground:{samples:boots.length,error:stats(boots),stationarySupportPairs:support},alpha:{samples:probes.length,distances:stats(probes),border:stats(margins),wispsOver20:marks,maxOtherPixels:Math.max(...r.map(t=>t.islands.pixels))},
   sword:{single:m.single,vectorTests:vectors.length,maxVectorError:Math.max(...vectors),motion:stats(motions),gripPixels:stats(r.map(q=>q.weapon.atGrip)),alpha100IoU:stats(r.slice(0,96).map(q=>q.swordAudit.iou)),
     basis:'A3 isolated sword and arc at registered grip. New grip/edge masks, overlap and trace filtering deliberately change pixels. See main/frames.json for each sample.'},movement};
 write(p.join(dir,'audit.json'),report);
 console.log(JSON.stringify({tag,ok:report.ok,views,parts:report.parts,old:m.defaultMatches,hand:change,hits,active:active.length,ground:boots.length,support,probes:probes.length,margin:report.alpha.border.min,wrap,blade:report.sword.alpha100IoU}));
};