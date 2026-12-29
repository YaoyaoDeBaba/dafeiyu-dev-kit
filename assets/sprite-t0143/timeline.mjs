// Full-resolution PTS in, display-order indices out. Measurements use a small
// antialiased sketch only. Pixel export always starts from the original frame.
import { ensure, round, quantile, median, sum, mean, clamp, stats } from './lib/base.mjs';
import { spriteMath } from './lib/upstream.mjs';

export function sketch({width:W,height:H,rgba:src,index,pts}){
  const ratio=Math.min(1,108/Math.max(W,H)),w=Math.max(1,Math.round(W*ratio)),h=Math.max(1,Math.round(H*ratio));
  const rgba=Buffer.alloc(w*h*4),kind=new Float32Array(w*h);
  const sx=Math.min(5,Math.floor(W/w)),sy=Math.min(5,Math.floor(H/h));
  const grade=1/(sx*sy);
  let hot=0,sx1=0,sy1=0,sx2=0,sy2=0,sxy=0,area=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let r=0,g=0,b=0,a=0,flame=0,m=0;
    for(let v=0;v<sy;v++){
      const row=W*Math.floor((y+(v+.5)/sy)*H/h);
      for(let u=0;u<sx;u++){
        const i=(row+Math.floor((x+(u+.5)/sx)*W/w))*4;
        const R=src[i],G=src[i+1],B=src[i+2],A=src[i+3]/255;
        // Soft occupancy excludes green background shimmer. Accent signal
        // uses saturated bright pixels, including white-hot blade cores.
        const cover=clamp((Math.max(R,B)-G+24)/22)*A;
        r+=R*A;g+=G*A;b+=B*A;a+=A;m+=cover;
        flame+=clamp((R-175)/73)*clamp((R-B-32)/85)*cover;
      }
    }
    const j=y*w+x;
    rgba[4*j]=Math.round(r*grade);rgba[4*j+1]=Math.round(g*grade);
    rgba[4*j+2]=Math.round(b*grade);rgba[4*j+3]=a?255:0;
    const mask=clamp(m*grade);
    kind[j]=mask;area+=mask;
    const k=flame*grade;
    hot+=k;sx1+=x*k;sy1+=y*k;sx2+=x*x*k;sy2+=y*y*k;sxy+=x*y*k;
  }
  const z=Math.max(hot,.01),mx=sx1/z,my=sy1/z,xx=sx2/z-mx*mx,yy=sy2/z-my*my,xy=sxy/z-mx*my;
  return {index,pts,width:w,height:h,rgba,kind,area:area/(w*h),accent:{area:hot/(w*h),x:mx/w,y:my/h,
    line:Math.hypot(xx-yy,2*xy)/Math.max(1,xx+yy),
    angle:Math.atan2(2*xy,xx-yy)/2}};
}

function distance(a,b){
  const w=a.width,h=a.height,u=a.rgba,v=b.rgba,k=a.kind,l=b.kind;
  let rgb=0,occ=0,weight=0,legs=0,legWeight=0;
  for(let i=0;i<w*h;i++){
    const j=4*i,m=Math.max(k[i],l[i]),delta=Math.abs(k[i]-l[i]);
    if(m<.02)continue;
    const dr=Math.abs(u[j]-v[j]),dg=Math.abs(u[j+1]-v[j+1]),db=Math.abs(u[j+2]-v[j+2]);
    const d=m*Math.max(0,(dr*2+dg*2+db)*.2-1.5);
    rgb+=d;occ+=delta;weight+=m;
    if(i>=w*h*.66){legs+=d+40*delta;legWeight+=m;}
  }
  const z=Math.max(w*h*.06,weight);
  const c=a.accent,d=b.accent;
  // Penalize orientation changes only if both PCA directions are informative.
  const confidence=Math.min(c.line,d.line)*clamp(Math.min(c.area,d.area)*110);
  const sweep=confidence*Math.abs(Math.sin(c.angle-d.angle));
  const pulse=Math.min(1,Math.abs(c.area-d.area)*45);
  const value=(rgb+40*occ)/z+5*sweep+6*pulse;
  return {value,rgb:rgb/z,occupancy:occ/z,legs:legs/Math.max(w*h*.012,legWeight),sweep,pulse};
}
export function measure(sketches) {
  const cache=new Map(),n=sketches.length;
  function compare(i,j){
    const key=Math.min(i,j)*n+Math.max(i,j);
    if(!cache.has(key)) cache.set(key,distance(sketches[i],sketches[j]));
    return cache.get(key);
  }
  const d=(i,j)=>compare(i,j).value;
  const motion=sketches.map((s,i)=>({index:s.index,pts:s.pts,...compare(Math.max(0,i-1),i),...s.accent,occupancyArea:s.area}));
  return {compare,d,motion,n,sketches};
}

const standard=[24,36,48,60];
const seq=n=>Array.from({length:n},(_,i)=>i);
const compact=v=>Object.fromEntries(Object.entries(v).map(([k,d])=>[k,typeof d==='number'?round(d,k==='pts'?6:5):d]));
function importance(M) {
  const {n,d,motion}=M, seqD=motion.slice(1).map(x=>x.value);
  const high=Math.max(3,quantile(seqD,.75)), spike=Math.max(5,quantile(seqD,.9));
  const dup=Math.min(2.2,Math.max(.2,high*.063));
  const peaks=[];
  for(let i=1;i<n-1;i++){
    const before=d(i-1,i),after=d(i,i+1);
    const hold=after<Math.max(dup,before*.1);
    const flash=motion[i].pulse;
    const turn=Math.max(0,(before+after-d(i-1,i+1))*.5);
    const type=before>=spike&&flash>.35?'flare':before>=high&&hold?'arrest':
      before>=spike&&after>=high?'swing':before>=spike?'impulse':null;
    const priority=before/high+(hold?.36:0)+Math.min(turn/high,.5)*.45+flash*.28;
    if(type)peaks.push({i,index:motion[i].index,type,value:round(before),priority:round(priority)});
  }
  return {peaks:peaks.sort((a,b)=>b.priority-a.priority||a.i-b.i),scale:Math.max(high*.55,mean(seqD)),dup,high,spike};
}
// Event constraints are formed from pixels only. External event tables, when
// provided explicitly, are mandatory constraints. The QA oracle is separate.
function solve(M,k,strength,extra,loop=false) {
  const {n,d,sketches:s}=M, {scale,dup,peaks}=strength;
  ensure(k<=n&&k>1,'Frame budget outside range: '+k,'COUNT');
  const step=(n-1)/(k-1), maxSkip=Math.ceil(step*(loop?1.65:2.5));
  const mandatory=new Set([0,n-1,...extra]);
  ensure(mandatory.size<=k,'More explicit event frames than budget','EVENT_BUDGET');
  const marks=[...mandatory].sort((a,b)=>a-b);
  const needed=active=>1+[...active].sort((a,b)=>a-b).slice(1).reduce((p,x,i,a)=>p+Math.ceil((x-(i?a[i-1]:0))/maxSkip),0);
  const maxGap=Math.max(maxSkip,...marks.slice(1).map((x,i)=>Math.ceil((x-marks[i])/Math.max(1,k-marks.length+1))));
  // Relax gap if a user constraint requires it, without dropping the event.
  let cap=maxGap;
  while(1+sum(marks.slice(1).map((x,i)=>Math.ceil((x-marks[i])/cap)))>k)cap++;
  const countLimit=Math.min(k,Math.max(3,Math.floor(k*.7)));
  if(!loop) for(const mark of peaks){
    if(mandatory.size>=countLimit)break;
    if(mandatory.has(mark.i))continue;
    mandatory.add(mark.i);
    if(needed(mandatory)>k)mandatory.delete(mark.i);
  }
  const t0=s[0].pts,duration=s[n-1].pts-t0;
  const preferred=s.map(({pts})=>(pts-t0)/duration*(k-1));
  const tick=median(s.slice(1).map((v,i)=>v.pts-s[i].pts));
  const nominal=s.map(({pts})=>(pts-t0)/(duration+tick)*k);
  const energy=seq(n).map(()=>Array(cap+1).fill(Infinity));
  // A skipped exposure costs its nearest bracketing pose error, plus extra
  // cost for a reversal hidden by the chord. Preserve time, not just distance.
  for(let i=0;i<n;i++){
    let traveled=0;
    for(let j=i+1;j<Math.min(n,i+cap+1);j++){
      const v=d(i,j);
      traveled+=d(j-1,j);
      let loss=0;
      for(let f=i+1;f<j;f++){
        const residual=Math.min(d(i,f),d(f,j))/scale;
        const exposure=(s[f+1].pts-s[f-1].pts)*.5*(n-1)/duration;
        loss+=(residual**1.7)*clamp(exposure,.2,4);
      }
      energy[i][j-i]=loss+.18*Math.max(0,(traveled-v)/scale)
        +(v<dup?.44:0)+(loop?.45:.085)*(preferred[j]-preferred[i]-1)**2;
      if(mandatory.has(j))break;
    }
  }
  const back=seq(k).map(()=>new Int32Array(n).fill(-1));
  let prev=new Float64Array(n).fill(Infinity);prev[0]=0;
  for(let r=1;r<k;r++){
    const cur=new Float64Array(n).fill(Infinity);
    for(let j=r;j<=n-k+r;j++){
      const dev=Math.abs(r-preferred[j]);
      const drift=Math.abs(r-nominal[j]);
      const shift=(loop?1.2:.073)*dev**2+(loop?4:1.9)*Math.max(0,dev-1)**2
        +(mandatory.has(j)?34:1.5)*Math.max(0,drift-1.001)**2;
      for(let i=Math.max(r-1,j-cap);i<j;i++){
        const score=prev[i]+energy[i][j-i]+shift;
        if(score<cur[j]){cur[j]=score;back[r][j]=i;}
      }
    }
    prev=cur;
  }
  const picks=[];
  for(let j=n-1,i=k-1;i>=0;i--){
    ensure(j>=0,'No valid sampling path','TIMELINE');picks.push(j);j=back[i][j];
  }
  picks.reverse();
  ensure([...mandatory].every(j=>picks.includes(j)),'Required event omitted','TIMELINE');
  return {count:k,source:picks.map(j=>s[j].index),pts:picks.map(j=>s[j].sourcePts??s[j].pts),objective:round(prev.at(-1)),
    ...(s[0].sourcePts!=null?{editedPts:picks.map(j=>s[j].pts)}:{}),
    mandatory:[...mandatory].sort((a,b)=>a-b).map(j=>s[j].index),
    ...metrics(M,picks,strength)};
}
export function metrics(M,picks,strength=importance(M)){
  const {d,n,motion,sketches:s}=M, k=picks.length;
  const residual=[],gaps=[],increments=[],drift=[],jumps=[];
  for(let r=0;r<k;r++){
    const j=picks[r];
    drift.push(Math.abs((s[j].pts-s[0].pts)/(s.at(-1).pts-s[0].pts)*(k-1)-r));
    if(r){const i=picks[r-1];gaps.push(j-i);increments.push(d(i,j));jumps.push(1000*(s[j].pts-s[i].pts));}
  }
  for(let f=0,j=0;f<n;f++){
    while(j<k-1&&f>picks[j])j++;
    residual.push(Math.min(d(f,picks[j]),d(f,picks[Math.max(0,j-1)])));
  }
  const full=sum(motion.slice(1).map(x=>x.value));
  return {maxGap:Math.max(...gaps),maxGapMs:round(Math.max(...jumps),2),
    maxDriftFrames:round(Math.max(...drift)),meanDriftFrames:round(mean(drift)),
    nearDuplicates:increments.filter(v=>v<strength.dup).length,
    motionRetained:full<1e-9?1:round(sum(increments)/full),
    missedPose:stats(residual),step:stats(increments)};
}

function loopWindow(M,dt) {
  const {sketches:ss,n,d,compare,motion}=M, {width,height}=ss[0];
  ensure(n>=7,'At least seven frames required to check a cycle','LOOP');
  const {autocorrelation,pickPeriod,closureOf}=spriteMath();
  const mask={width,height,data:new Uint8Array(width*height)};
  for(let i=0;i<mask.data.length;i++){
    let count=0;for(const x of ss)if(x.kind[i]>.3)count++;
    if(count>=n*.13)mask.data[i]=1;
  }
  if(!mask.data.some(Boolean))mask.data.fill(1);
  const lo=Math.max(6,Math.round(.22/dt)),hi=n-1;
  ensure(hi>=lo,'Too little material to check a cycle','LOOP');
  const global=autocorrelation(ss,mask,{lo,hi});
  const legacy=pickPeriod(global.filter(x=>x.L<=Math.max(lo,n*.5)));
  const local=motion.slice(1),adj=Math.max(.05,median(local.map(x=>x.value)));
  const leg=Math.max(.05,median(local.map(x=>x.legs)));
  const amp=quantile(local.map(x=>x.value),.9);
  const table=global.map(({L,score})=>{
    const differences=seq(n-L).map(a=>compare(a,a+L));
    const full=mean(differences.map(x=>x.value)),legs=mean(differences.map(x=>x.legs));
    const avg=.68*full/adj+.32*legs/leg;
    const candidates=[];
    for(let a=0;a<n-L;a++){
      const b=a+L, match=d(a,b),contact=compare(a,b).legs;
      const half=compare(a,a+Math.round(L/2));
      const seam=d(b-1,a),seamLegs=compare(b-1,a).legs;
      const around=[-2,-1,0,1,2].filter(i=>a+i>=0&&b+i<n);
      const aligned=mean(around.map(i=>d(a+i,b+i)));
      const reverse=mean(around.map(i=>a-i>=0&&a-i<n?d(a-i,b+i):d(a+i,b+i)));
      const direction=aligned/Math.max(.1,reverse);
      const rel=seam/adj;
      const localSpeed=median([1,2,3].flatMap(j=>[d(a+j-1,a+j),d(b-j,b-j-1)]));
      const localRatio=seam/Math.max(.1,localSpeed);
      const score=(.7*match+.55*aligned)/adj+.35*contact/leg+.5*Math.abs(rel-1)
        +.15*Math.abs(seamLegs/leg-1)+Math.max(0,direction-.92)*1.3+(rel<.32?3:0)
        +(around.length<4?.32:0);
      candidates.push({a,b,score,match,contact,half:half.value,halfLeg:half.legs,seam,seamLegs,rel,localRatio,aligned,direction});
    }
    candidates.sort((a,b)=>a.score-b.score);
    return {L,luma:score,full,legs,avg,...candidates[0]};
  });
  // Favor a fundamental with support across the recording. A local low
  // at twice the period (or at a return to just half a stride) is insufficient.
  for(const p of table){
    const radius=Math.max(2,Math.round(p.L*.13));
    const neighborhood=table.filter(x=>Math.abs(x.L-p.L)<=radius);
    const floor=Math.min(...neighborhood.map(x=>x.avg));
    const prominence=Math.max(...neighborhood.map(x=>x.avg))-floor;
    const prominenceRelative=prominence/Math.max(.1,floor);
    const lower=table.filter(x=>x.L>=p.L*.4&&x.L<=p.L*.6);
    const halfScore=lower.length?Math.min(...lower.map(x=>x.avg)):p.half/adj;
    const overlap=n-p.L;
    const double=table.find(x=>x.L===2*p.L);
    // A near-identical double period with differing feet at the half
    // period indicates alternating left/right supports, even on a still torso.
    p.halfStride=!!(double&&double.L<=.78*n&&double.legs<.55*p.legs&&double.avg<.57*p.avg);
    const alternating=p.avg<.45&&p.halfLeg>Math.max(.85*leg,2*p.contact)&&p.half>.28*adj;
    p.sustained=overlap>=p.L*.65&&p.avg<=2.1
      &&p.avg<=floor*1.15+.05&&prominenceRelative>.25&&halfScore>p.avg*1.12
      &&(alternating||p.half>Math.max(amp*.65,p.match*1.4)&&p.halfLeg>p.contact*1.2);
    p.closure=closureOf(p.seam,adj,.62);
    p.ok=p.closure.ok&&p.match/adj<=1.6&&p.contact/leg<1.85&&p.aligned/adj<1.9&&p.direction<1.12&&p.localRatio<2.1
      &&(alternating||p.half>Math.max(1.2*adj,1.35*p.match))&&amp>.25&&!p.halfStride;
    const native=(ss[p.b].pts-ss[p.a].pts)*24;
    const budget=Math.min(Math.floor(p.L/6)*6,Math.max(6,Math.round(native/6)*6));
    p.budget=budget;p.native=native;
    p.rank=p.score+.3*p.avg+.4*(p.avg-floor)+6*Math.abs(Math.log(budget/native))+(p.ok?0:4);
  }
  const supported=table.filter(p=>p.ok&&p.sustained);
  const near=supported.length?Math.min(...supported.map(x=>x.L)):0;
  const choices=near?supported.filter(p=>p.L<=near*1.19):table;
  const selected=choices.sort((a,b)=>a.rank-b.rank||a.L-b.L)[0];
  const format=x=>compact({...x,closure:x.closure.ok});
  return {start:selected.a,end:selected.b,budget:selected.budget,valid:selected.ok,
    confidence:selected.ok?(near?'high':'medium'):'low',adjacent:round(adj),legAdjacent:round(leg),
    reason:near?'repeated full cycle':selected.ok?'single closure with aligned motion':'no safe closure',
    selected:format(selected),originalDetector:legacy,curve:table.sort((a,b)=>a.L-b.L).map(format)};
}

export function schedule(sketches,meta,options={}) {
  const {mode='attack',count=null,start=0,end=null,events=[],fps=24}=options;
  ensure(['attack','once','loop'].includes(mode),'mode must be attack, once or loop');
  ensure(fps===24,'The editor target is 24 fps');
  ensure(start>=0&&Number.isFinite(start)&&(end===null||Number.isFinite(end)&&end>start&&end<=meta.duration+.001),'Invalid time window');
  ensure(count==null||Number.isInteger(count)&&count>=6&&count%6===0,'Count must be a positive multiple of 6','COUNT');
  ensure(sketches.length===meta.n&&sketches.every((x,i)=>i===x.index&&meta.pts[i]===x.pts&&(i===0||x.pts>sketches[i-1].pts)),'Index or PTS mismatch','PTS');
  const dt=median(meta.pts.slice(1).map((p,i)=>p-meta.pts[i]));
  const warnings=[];
  let part=sketches.filter(x=>x.pts>=start&&(end==null||x.pts<end));
  ensure(part.length>=6,'Fewer than six exposures in requested interval','COUNT');
  let loop=null;
  if(mode==='loop'){
    ensure(part.length<=720,'For a period scan choose a shorter --start / --end interval (up to 720 exposures).','RESOURCE');
    loop=loopWindow(measure(part),dt);
    loop.sourceFirst=part[loop.start].index;loop.excludedReturn=part[loop.end].index;
    if(loop.valid)part=part.slice(loop.start,loop.end);
    else warnings.push('LOOP_UNSAFE');
    if(loop.confidence==='medium')warnings.push('SINGLE_CYCLE_ONLY');
  }
  // Apply only explicit user exclusions. Keep original input ids and PTS so
  // every selected cell remains traceable, including across a removed swing.
  let removedSeconds=0;
  if(options.exclude?.length){
    const excluded=new Set(options.exclude);
    ensure(mode==='attack'&&meta.sha256&&options.sourceSHA256===meta.sha256&&Array.isArray(options.exclude)
      &&excluded.size===options.exclude.length&&options.exclude.every(i=>Number.isInteger(i)&&i>=part[0].index&&i<=part.at(-1).index&&!events.includes(i)),
      'Cannot exclude events, frames outside the window or unpinned inputs','EXCLUDE');
    // Removing a segment must also remove its dwell from the optimizer;
    // otherwise it spends the saved frame budget on the two cut boundaries.
    part=part.flatMap(frame=>{
      if(excluded.has(frame.index)){
        removedSeconds+=Math.min(meta.pts[frame.index+1]??meta.duration,end??meta.duration)-frame.pts;
        return [];
      }
      return [{...frame,sourcePts:frame.pts,pts:round(frame.pts-removedSeconds,6)}];
    });
    ensure(part.length>=6,'Fewer than six frames remain after exclusions','COUNT');
    warnings.push('MANUAL_EXCLUSION');
  }
  const first=part[0].index,last=part.at(-1).index,n=part.length;
  const duration=Math.min(meta.pts[last+1]??meta.duration,end??meta.duration)-part[0].pts-
    (part.at(-1).sourcePts!=null?part.at(-1).sourcePts-part.at(-1).pts:0);
  const target=duration*fps;
  // A bad drawing is unavailable for sampling, but its time is still part of
  // the performance. Keep it in the motion record and the loss diagnostics.
  const skip=new Set(options.avoid??[]);
  if(skip.size){
    ensure(mode==='attack'&&meta.sha256&&options.sourceSHA256===meta.sha256&&Array.isArray(options.avoid)
      &&skip.size===options.avoid.length&&options.avoid.every(i=>Number.isInteger(i)&&i>first&&i<last
        &&!events.includes(i)&&!options.exclude?.includes(i)),
      'Avoided images must be interior, distinct, pinned, non-excluded and unlocked','AVOID');
    warnings.push('MANUAL_AVOID');
  }
  const available=skip.size?part.filter(s=>!skip.has(s.index)):part;
  const limit=available.length;
  ensure(limit>=6,'Fewer than six usable frames','COUNT');
  const extra=events.map(i=>{
    const j=available.findIndex(x=>x.index===i);
    ensure(j!==-1,'Event outside window: '+i,'EVENT_RANGE');return j;
  });
  const M=measure(part), strength=importance(M);
  const selectable=skip.size?measure(available):M;
  const usable=skip.size?importance(selectable):strength;
  const fullIndex=skip.size?new Map(part.map((s,i)=>[s.index,i])):null;
  if(count)ensure(count<=limit,'Frame count exceeds source. Do not pad with duplicates.','COUNT');
  const nearest=Math.min(Math.floor(limit/6)*6,Math.max(6,Math.round(target/6)*6));
  const budgets=[...new Set([...standard.filter(x=>x<=limit),...(count?[count]:[]),nearest])].sort((a,b)=>a-b);
  const minimum=new Set([0,limit-1,...extra]).size;
  const candidates=budgets.filter(k=>k>=minimum).map(k=>{
    const r=solve(selectable,k,usable,extra,mode==='loop');
    if(skip.size)Object.assign(r,metrics(M,r.source.map(i=>fullIndex.get(i)),strength));
    const speed=target/k;
    const flags=[];
    if(mode==='loop'&&Math.abs(speed-1)>.115)flags.push('LOOP_SPEED');
    if(mode!=='loop'&&speed>2.1)flags.push('FAST_PLAYBACK');
    if(r.motionRetained<.83)flags.push('POSE_LOSS');
    if(r.maxDriftFrames>1.5)flags.push('TIMING_DRIFT');
    return {...r,speed:round(speed),seconds:round(k/fps,6),flags};
  });
  ensure(candidates.length,'No frame budget fits the explicit events','EVENT_BUDGET');
  // For slow attacks use the smallest budget that passes the speed, motion
  // and timing envelope. For continuous actions preserve the recorded pace.
  let preferred=candidates.find(r=>r.count===nearest)||candidates.at(-1);
  if(mode==='attack'){
    preferred=candidates.find(r=>!r.flags.length&&r.motionRetained>=.88&&r.missedPose.p95<=strength.scale*.92)||preferred;
  }
  const selected=count?candidates.find(r=>r.count===count):preferred;
  ensure(selected,'Count too small for mandatory events','EVENT_BUDGET');
  if(loop?.valid){
    const seam=M.d(0,n-1),ratio=seam/Math.max(.01,selected.step.median);
    loop.exportSeam=compact({distance:seam,step:selected.step.median,ratio});
    if(ratio>1.95||ratio<.3)warnings.push('LOOP_REVIEW_SEAM');
    if(meta.delta?.sd>dt*.12)warnings.push('VFR_CHECK_PHASE');
  }
  if(strength.high===3&&strength.scale<=1.66&&selected.step.max<.5)warnings.push('LITTLE_MOTION');
  if(options.review&&options.review.hits.length!==options.review.expectedHits)warnings.push('HIT_COUNT_REVIEW');
  warnings.push(...selected.flags);
  return {mode,fps,range:{first,last,duration:round(duration,6),frames:n},loop,
    ...(options.review?{reviewed:true}:{}),
    ...(skip.size?{avoided:options.avoid,usableFrames:limit}:{}),
    ...(options.exclude?.length?{excluded:options.exclude,removedSeconds:round(removedSeconds,6)}:{}),
    motion:M.motion.map((m,i)=>part[i].sourcePts==null?compact(m):{...compact(m),editedPts:m.pts,pts:part[i].sourcePts}),
    adjacent:stats(M.motion.slice(1).map(x=>x.value)),thresholds:compact({scale:strength.scale,dup:strength.dup,high:strength.high,spike:strength.spike}),
    lowMotionPairs:M.motion.slice(1).filter(x=>x.value<strength.dup).length,
    landmarks:strength.peaks,explicitEvents:events,candidates,preferred:preferred.count,selected,warnings};
}
export function planTimeline(frames,meta,options){return schedule(frames.map(sketch),meta,options);}

// This sidecar does not change editor metadata. Unknown original indices are
// deliberately null. Input PTS and edited PTS are distinct from output time.
export function decisionTrace(job,plan,source){
  const {hits,expectedHits,originalByInput}=job.review;
  ensure(plan.reviewed&&source.sha256===job.sourceSHA256&&(!originalByInput||originalByInput.length===source.n),
    'Review data does not match the decoded input','REVIEW');
  const {selected}=plan;
  const inputs=selected.source.map((i,g)=>({
    g,i,f:originalByInput?.[i]??null,pts:source.pts[i],editedPts:selected.editedPts?.[g]??source.pts[i],
    outputSeconds:round(g/plan.fps,6),decision:hits.includes(i)?'hit':job.events.includes(i)?'keep':'sampled'
  }));
  return {schema:'dafeiyu/trace-1',sourceSHA256:source.sha256,expectedHits,hits,excluded:job.exclude??[],
    ...(job.avoid?.length?{avoided:job.avoid}:{}),inputs};
}
