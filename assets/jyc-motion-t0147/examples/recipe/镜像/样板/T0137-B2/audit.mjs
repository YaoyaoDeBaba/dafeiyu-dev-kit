// CLI for simultaneous assembly regression and optical checks. F19..37 is always labelled seen.
import {stable,ensure,ticket,judge,save} from '../T0137-A/driver.mjs';
import {dir,prev,rule,assemble,check,monitor,finish} from './adapter.mjs';
import I from '../tools/io.cjs';
import calibrate from './calibrate.cjs';
const {fs,sha,read,write}=I;
const actions=['check','sample','measure','retest','freeze'];
function summary(run){
 const {rows,tracked}=run,ref=run.inspection.lower,controls=rows.filter(r=>r.control).map(r=>r.f);
 const summarize=filter=>{
   const list=rows.filter(filter);let core=0,probe=0,through=0,unique=0;
   for(let row of list){
      const s=tracked.source.find(z=>z.f===row.f);
      const intact=Object.values(s.fixed).every(a=>a.lost===0);
      core+=+intact;probe+=+!s.bad.length;through+=+(intact&&row.pass&&!s.bad.length);
      unique+=ref.find(z=>z.f===row.f).total
   }
   return {n:list.length,body:list.filter(r=>r.body>=.9).length,head:list.filter(r=>r.head>=.85).length,joint:list.filter(r=>r.joint<=8).length,neck:list.filter(r=>r.neck<=5).length,travel:list.filter(r=>r.extra<=4).length,core,probe,through,unique};
 };
 const repeated=run.plan.runs.filter(g=>g.last>g.first);
 const type=row=>row.control?'key':repeated.some(g=>row.f>=g.first&&row.f<=g.last&&controls.some(k=>k>=g.first&&k<=g.last))?'repeat':'tween';
 return Object.fromEntries(['all','key','repeat','tween','nonkey'].map(k=>[k,summarize(r=>k==='all'||(k==='nonkey'?!r.control:type(r)===k))]))
}
// Controls must be testable before any validation labels exist. One tracker per image
// prevents discontinuous scoring of a sparse list as if it were consecutive video.
async function keyAudit(api,t,folder){
 const root=dir+folder+'/',marks=read(t.job.marks===prev+'marks.json'?t.job.marks:root+'key-labels.json');
 const keys=t.conf.take.keys.map(z=>z.at);
 const labels=Object.fromEntries(keys.map(k=>[k,marks[k]]));
 const zones=calibrate(labels,folder==='event'||folder==='same'?prev:root);
 return api.ev('('+function(labels,zones){
    const {seq,R,createTracking}=live;
    const checks=seq.controls.map(f=>{
       const s=seq.frame(f),mon=createTracking(cfg.tracking,R),ref=R.img[String(f)];
       mon.sample(f,s.b,s.layers,ref,zones[f]);
       const m=R.metrics(ref,labels[f],s.actual),res=mon.finish(),z=res.source[0];
       const lost=Object.entries(z.fixed).filter(([k,v])=>v.lost).map(([id,v])=>[id,v.lost,v.minus.box]);
       return {f,body:m.body,head:m.head,joint:m.maxJoint,neck:m.neckMax,lost,bad:z.bad,pass:res.pass&&m.pass&&!lost.length&&!z.bad.length}
    });
    return {pass:checks.every(r=>r.pass),checks}
 }+')('+JSON.stringify(labels)+','+JSON.stringify(zones)+')')
}
export default async function(api){
 const [, , ,action='check',folder='same',tag='result']=process.argv;
 ensure(actions.includes(action)&&/^[\w-]+$/.test(folder)&&/^[\w-]+$/.test(tag),'invalid action or folder');
 const root=dir+folder+'/',same=folder==='same',regression=same||folder==='event',out=root+tag;
 const t=ticket((same?prev:root)+'job.json'),plan=read(root+'plan.json');
 const entry=read(root+'split.lock.json');
 stable(entry.lock);stable(t.lock);
 ensure(plan.keys.join()===t.conf.take.keys.map(k=>k.at).join()&&plan.holdout.join()===t.job.holdout.join()&&t.cost.within,'key mismatch');
 ensure(Object.values(t.conf.character.donors).every(d=>plan.keys.some(f=>d.file===t.job.references[f])),'unregistered image');
 if(regression){
   stable(read(prev+'production.lock.json').lock);stable(read(prev+'first.result.json').evidence)
 }else{
   stable(read(dir+'next.lock.json').lock);
   ensure(folder==='next'&&t.job.mode==='holdout'&&t.job.manualInbetweens.length===0&&t.job.keyBudget===rule.maxKeys,'budget or split changed');
   ensure(t.exposures.every(f=>t.job.references[f]===root+I.file(f))&&t.job.marks===root+'marks.json'&&t.job.calibration===root+'calibration.json','unregistered labels or images');
   ensure(t.job.tracking==='T0137-A/tracking.json'&&t.conf.take.keys.every(k=>t.conf.character.donors[k.pose].file===t.job.references[k.at]),'unregistered control');
   ensure(t.job.holdout.length===t.exposures.length-t.conf.take.keys.length,'incomplete assessment');
   if(['retest','measure'].includes(action)){
     stable(read(root+'production.lock.json').lock);
     stable(read(root+'examination.lock.json').lock)
   }
 }
 if(!regression&&['sample','freeze'].includes(action))ensure(!fs.existsSync(root+'production.lock.json'),'sealed preview');
 if(!regression&&['measure','retest'].includes(action)){
    ensure(!fs.existsSync(out+'.json'),'immutable batch');
    ensure(action==='measure'?tag==='first':tag!=='first'&&fs.existsSync(root+'first.json'),'first before repeat');
 }
 await assemble(api,t,plan,['sample','check','freeze'].includes(action));
 const pre=await check(api,t,action==='freeze'||action==='check');
 console.log('rig',folder,JSON.stringify(pre));
 if(action==='sample'||action==='freeze'){
   pre.static=await keyAudit(api,t,folder);
   write(root+'donor-check.json',pre.static);
   console.log('static rejected',pre.static.checks.filter(z=>!z.pass).map(z=>z.f))
 }
 if(action==='freeze'){
   ensure(!regression&&pre.pass&&pre.static.pass&&t.job.manualInbetweens.length===0,'invalid geometry or repeated production');
   stable(t.lock);stable(entry.lock);
   save(root+'production.lock.json',{at:new Date().toISOString(),pre,lock:{...entry.lock,...t.lock,[root+'key-labels.json']:sha(root+'key-labels.json'),[root+'author.json']:sha(root+'author.json'),[root+'split.lock.json']:sha(root+'split.lock.json')}});return
 }
 if(action==='check'){ensure(pre.pass,'fix geometry');return}
 if(action==='sample'||action==='measure'||action==='retest'){
    const p=await api.ev('('+function(){
       const {R,seq}=live,start=seq.controls[0],end=seq.controls.at(-1);
       const sheet=R.make(1520,Math.ceil((end-start+1)/5)*294),g=R.ctx(sheet);
       g.fillStyle='#92a59d';g.fillRect(0,0,sheet.width,sheet.height);g.font='bold 14px sans-serif';
       for(let f=start;f<=end;f++){
         seq.frame(f);let x=(f-start)%5*304,y=Math.floor((f-start)/5)*294;
         g.drawImage(R.surface,190,72,800,692,x,y,304,263);g.fillStyle='#182a33';g.fillRect(x,y+263,304,31);g.fillStyle=seq.controls.includes(f)?'#eaba80':'#a2f3d7';g.fillText('F'+f+(seq.controls.includes(f)?'    KEY':''),x+12,y+284)
       }
       return R.snap(sheet)
    }+')()');
    fs.writeFileSync(out+'.png',Buffer.from(p,'base64'));
    if(action==='sample')return
 }
 const contacts=read(root+'contacts.json');
 ensure(t.exposures.every(k=>['A','B','AB','-'].includes(contacts[k])),'missing side labels');
 const evidence=Object.fromEntries([t.job.marks,t.job.calibration,root+'contacts.json',...Object.values(t.job.references)].map(p=>[p,sha(p)]));
 await monitor(api,contacts);
 const assessed=await judge(api,t);
 const detail=await finish(api);
 const run={mode:regression?'seen-regression':'timing-known / shape-withheld',plan,cost:t.cost,pre,...assessed,...detail,evidence,manualReviewRequired:true};
 run.summary=summary(run);
 run.automatic=pre.pass&&assessed.pass&&detail.inspection.contact.pass===true&&t.cost.within;
 stable(t.lock);stable(entry.lock);stable(evidence);
 if(regression)write(out+'.json',run);else save(out+'.json',run);
 console.log('outcome',JSON.stringify(run.summary),'mechanical',run.samples,run.math,run.boundary,run.straight,run.minDet,'status',run.automatic);
 const crop=await api.ev('live.review(live,analysisResult)');
 if(crop)fs.writeFileSync(out+'-review.png',Buffer.from(crop,'base64'));
 if(!regression)ensure(run.automatic,'automatic gate failed, preserve evidence');
}
