'use strict';
const {fs,p,assert,root,read,json,sha,write,files,record,rel,run,actionDir,product}=require('./core.cjs');
const worst=(r,k)=>Math.max(...r.map(t=>t[k])),min=(r,k)=>Math.min(...r.map(t=>t[k])),sum=(r,k)=>r.reduce((n,q)=>n+q[k],0);
function example(a,b){
 const base=product(a,b),dir=actionDir(a,b),r=json(p.join(base,'report.json')),runMode=a==='run';
 const raw=json(p.join(base,runMode?'review.json':'proof/coverage.json'));
 const rows=runMode?raw.rows.slice(0,18).map((row,i)=>{
    const t=raw.tracked.source[i];return {...row,core:sum(Object.values(t.fixed),'lost'),probes:t.bad,extra:t.over,regions:t.fixed}
 }):raw.samples.map(t=>({f:t.f,body:t.body,head:t.head,neck:t.neck,extra:t.fullMore,core:t.dropped.reduce((s,k)=>s+k[1],0),probes:t.failed,regions:t.dropped,feet:t.feet}));
 const fail=rows.filter(q=>q.body<.90||q.head<.85||q.neck>5||q.core||q.probes.length).map(t=>t.f);
 const result={source:a,kind:'seen regression',count:rows.length,geometry:r.geom||r.geometry,head:min(rows,'head'),body:min(rows,'body'),neck:worst(rows,'neck'),coreWithOverlap:sum(rows,'core'),probesFailed:rows.reduce((s,t)=>s+t.probes.length,0),fail,
   contacts:runMode?r.geom.contacts:r.quality.contact,seam:runMode?r.seam:r.quality.seam,offline:r.offline,
   imageGateIncludingSeam:runMode?r.fullComparisonIncludingSource75:r.quality.fullGate,rows};
 if(runMode){assert.deepEqual(fail,[]);assert.equal(r.seam.lower.total,402);assert(r.playbackChecks)}
 else{assert.deepEqual(r.quality.body.failed,[22,23]);assert.equal(r.quality.neck.failed.length,27);assert.equal(result.coreWithOverlap,8815);assert.equal(result.probesFailed,4);assert.equal(r.quality.fullGate,false)}
 const out=p.join(dir,'metrics.json');
 if(!fs.existsSync(out))write(out,result);else assert.deepEqual(json(out),JSON.parse(JSON.stringify(result)));
 console.log(a,result.count,'min IoU',result.body,result.head,'core',result.coreWithOverlap,'probes failed',result.probesFailed,'including seam',result.imageGateIncludingSeam);
 return result
}
function flags(v,q,cfg){
 const bad=[];
 if(q.body<.9||q.head<.85)bad.push('silhouette');
 if(q.joint==null||q.joint>.04*cfg.H)bad.push('joint');
 if(q.neck>.025*cfg.H)bad.push('neck');
 if(q.collar)bad.push('collar-inspect');
 if(q.core)bad.push('core');
 if(q.probeFailures.length||q.invalid.length||!q.solid||!q.open)bad.push('probe');
 if(q.feet.some(v=>!Number.isFinite(v.delta)||v.sourceContact!==v.actualContact||v.delta>1))bad.push('foot');
 if(v.math>.1||v.boundary>1||v.straight>1e-6||!(v.det>0)||v.fail.length)bad.push('connection');
 if(v.mismatch)bad.push('playback');
 if(!q.hand||q.hand!==v.hand||cfg.weapon?.length&&(!v.withoutWeaponDelta||!v.remaining||!cfg.weapon.every(k=>v.layers.includes(k))))bad.push('hand');
 if(q.material.black)bad.push('color');
 return bad;
}
function score(a,b){
 const L=require('./layers.cjs'),ctx=L.get(a,b),{cfg,dir,output:out}=ctx;
 const cap=json(p.join(out,'proof/capture.json')),coverage=json(p.join(out,'proof/coverage.json')),N=cfg.frames,q=coverage.slice(0,N),end=coverage[N],all=cap.rows;
 assert.equal(cap.html,sha(p.join(out,'index.html')));assert.equal(all.length,N+1);assert.equal(coverage.length,N+1);
 const assembly=json(p.join(dir,'assembly.json')),plan=json(p.join(dir,'sample.json')),r=all.slice(0,N);
 const samples=sum(all,'samples');assert.equal(samples,32*N+1);
 const geometry={samples,pairs:sum(all,'pairs'),maxAnchor:worst(all,'math'),maxBoundary:worst(all,'boundary'),straight:worst(all,'straight'),minDet:min(all,'det'),faultCount:all.reduce((s,x)=>s+x.fail.length,0),playbackDelta:sum(all,'mismatch')};
 if(cfg.editProbe){
   const edit=all.map(t=>t.edit);
   geometry.edit={...cfg.editProbe,samples:edit.length,failed:edit.filter(t=>!t.ok).length,maxResidual:worst(edit,'residual'),maxBodyDiff:worst(edit,'bodyDelta'),minTipTravel:min(edit,'tipTravel'),minPixelChange:min(edit,'delta')};
 }
 const image={bodyMin:min(q,'body'),bodyMean:sum(q,'body')/N,headMin:min(q,'head'),fullMin:min(q,'full'),headMean:sum(q,'head')/N,neckMax:worst(q,'neck'),visibleJointMax:q.some(x=>x.joint==null)?null:worst(q,'joint'),independent:!!cfg.independentLabels,
   skinOutside:q.some(x=>x.collar===null)?null:sum(q,'collar'),darkMaterial:sum(q.map(t=>t.material),'black'),possibleGreen:sum(q,'green'),isolatedPixels:sum(q,'speck'),maxHole:Math.max(...q.map(x=>x.island[0])),
   zones:q.reduce((s,x)=>s+Object.keys(x.areas).length,0),regionsWithLoss:q.reduce((s,x)=>s+Object.values(x.areas).filter(v=>v.lost).length,0),
   coreWithOverlap:sum(q,'core'),wholeLoss:sum(q,'fullLost'),wholeExtra:sum(q,'extra'),solid:sum(q,'solid'),open:sum(q,'open'),missingProbes:q.reduce((s,x)=>s+x.probeFailures.length,0),invalidProbes:q.reduce((s,x)=>s+x.invalid.length,0)};
 const feet=[0,1].map(j=>{const stats=q.map(x=>x.feet[j]),events=key=>stats.flatMap((v,f)=>v[key]!==stats.at(f-1)[key]?[{f,down:v[key]}]:[]);
   return {foot:j,ref:stats.filter(x=>x.sourceContact).length,actual:stats.filter(x=>x.actualContact).length,missed:stats.flatMap((x,f)=>x.actualContact===x.sourceContact?[]:[f]),maxError:stats.every(v=>v.delta!=null)?worst(stats,'delta'):null,sourceEvents:events('sourceContact'),actualEvents:events('actualContact')}
 });
 const seam={endReference:{body:end.body,head:end.head,core:end.core,neck:end.neck,flags:flags(all[N],end,cfg)},matched:{},travel:{}};
 for(const d of ['render','matte'])seam.matched[d]=sha(p.join(out,'work',d,'F00.png'))===sha(p.join(out,'work',d,L.pad(N)+'.png'));
 const travel=[];
 for(let i=0;i<N;i++){
   let d={},j=(i+1)%N;
   for(const [key,u]of Object.entries(r[i].points)){
     let v=r[j].points[key];d[key]=Math.hypot(v[0]-u[0],v[1]-u[1]);
   }
   if(i===N-1)seam.travel=d;
   travel.push({f:i,next:j,max:Math.max(...Object.values(d)),point:Object.keys(d).sort((a,b)=>d[b]-d[a])[0]})
 }
 const movies=[];
 for(const [name,count]of [['cycle',N],[a,N*(cfg.repeats||3)],['compare',N*5]]){
   const file=p.join(out,name+'.mp4'),stream=JSON.parse(run('ffprobe',['-v','error','-count_frames','-select_streams','v:0','-show_entries','stream=codec_name,width,height,pix_fmt,r_frame_rate,nb_read_frames,duration','-of','json',file])).streams[0];
   assert.equal(+stream.nb_read_frames,count);assert.equal(stream.r_frame_rate,cfg.fps+'/1');assert.equal(stream.pix_fmt,'yuv420p');assert.equal(stream.codec_name,'h264');
   assert(Math.abs(+stream.duration-count/cfg.fps)<.001);
   run('ffmpeg',['-v','error','-xerror','-i',file,'-f','null','-']);movies.push({name,...stream})
 }
 const fail=q.flatMap((t,i)=>{const failures=flags(r[i],t,cfg);return failures.length?[{f:i,failures}]:[]});
 const operational=!cap.errors.length&&!cap.network.length&&cap.checks.every(x=>x.ok)&&seam.matched.matte&&seam.matched.render&&!geometry.playbackDelta&&r.every(v=>v.layers.length);
 const artGate=operational&&!fail.length&&!seam.endReference.flags.length;
 const base={id:a,source:plan.source,frames:N,fps:cfg.fps,start:plan.start,endCheck:plan.endCheck,keys:plan.keys,poses:assembly.authored,parts:assembly.pieces,
   atlasBytes:files(p.join(out,'rig/atlas')).reduce((s,f)=>s+fs.statSync(f).size,0),geometry,image,feet,seam,
   maxTravel:travel.sort((a,b)=>b.max-a.max).slice(0,5),offline:{controls:cap.checks.length,perf:cap.perf,network:cap.network,errors:cap.errors,layouts:cap.layouts},movies,
   operational,artGate,fail,limitations:['Manual structure review required','No game / device run','Equipment toggle tests part ownership only',...(cfg.independentLabels?[]:['Shared marks are registration checks only'])]};
 write(p.join(out,'report.json'),{...base,files:files(out,(_,e)=>e.name!=='work').map(f=>record(f,out))});
 console.log(JSON.stringify({geometry,image,feet,fail:fail.length,operational,artGate}));return base;
}
function selftest(){
 const q={body:.96,head:.96,joint:0,neck:0,feet:[{delta:0}],probeFailures:[],invalid:[],solid:1,open:1,hand:'B',material:{black:0}},v={hand:'B',det:1,math:0,boundary:0,straight:0,fail:[]},c={H:200};
 assert.deepEqual(flags(v,q,c),[]);
 const cases=[['joint',{}, {joint:9}],['connection',{math:.101},{}],['connection',{boundary:1.01},{}],['connection',{det:-.01},{}],['hand',{hand:'A'},{}],['probe',{},{probeFailures:[1]}],['neck',{},{neck:5.1}],['core',{},{core:1}],['color',{},{material:{black:1}}],['foot',{},{feet:[{delta:0,sourceContact:true,actualContact:false}]}]];
 for(const [name,vv,qq]of cases)assert(flags({...v,...vv},{...q,...qq},c).includes(name));return cases.map(([name])=>name);
}
module.exports={example,flags,score,selftest};
