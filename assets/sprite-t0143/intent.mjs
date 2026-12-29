// Intent is an advisory pass, separate from schedule(). No inferred hit,
// deletion or approval ever enters the production job without a user action.
import {ensure,clamp,quantile,median,round} from './lib/base.mjs';
import {alignProfile,adjacentRepeats} from './align-intent.mjs';

export function phases(take){
  ensure(take?.schema==='dafeiyu/take-1'&&take.rows?.length&&take.sheet?.length,'Expected take.json','INTENT');
  const first=take.rows[0].f,entries=[];
  let length=0,prev=-1;
  for(const {f,ticks} of take.sheet){
    const row=take.rows[f-first];
    ensure(row?.f===f&&f>prev&&Number.isInteger(ticks)&&ticks>0,'Invalid exposure','INTENT');
    if(row.hits?.length)entries.push({f,tick:length,ids:row.hits});
    prev=f;length+=ticks;
  }
  ensure(take.rows.filter(r=>r.hits?.length).length===entries.length,'Hit missing from exposure sheet','INTENT');
  return entries.map(item=>({...item,phase:item.tick/length}));
}

const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1]];
function signal(a,b){
  if(!a||!b||Math.min(a.confidence,b.confidence)<.65)return null;
  const vector=q=>diff(q.tip,q.grip),l=(Math.hypot(...vector(a))+Math.hypot(...vector(b)))*.5;
  if(l<1e-5)return null;
  // A tracked foot cancels camera translation when the same foot is planted.
  const camera=a.support&&a.support===b.support&&point(a.foot)&&point(b.foot)?diff(a.foot,b.foot):[0,0];
  const dx=q=>Math.hypot(...diff(diff(a[q],b[q]),camera))/l;
  return clamp(.6*dx('tip')+.25*dx('grip')+.15*Math.hypot(...diff(vector(a),vector(b)))/l);
}
function score(motion,tracking){
  const cadence=median(motion.slice(1).map((m,i)=>m.pts-motion[i].pts));
  const marks=new Map();
  for(const row of tracking){
    ensure(Number.isInteger(row.i)&&motion[row.i]?.index===row.i&&!marks.has(row.i)&&point(row.grip)&&point(row.tip)
      &&Number.isFinite(row.confidence)&&row.confidence>=0&&row.confidence<=1,'Invalid or duplicate track row','TRACK');
    marks.set(row.i,row);
  }
  return motion.map((m,i)=>{
    const prev=motion[i-1]||m;
    const dt=i?m.pts-prev.pts:cadence;
    const warm=Math.min(prev.area,m.area);
    const accent=warm>=.002?Math.hypot(m.x-prev.x,m.y-prev.y):0;
    const tracked=signal(marks.get(i),marks.get(i-1));
    const strength=tracked==null?m.value*(1+Math.min(.65,1.8*accent)):m.value*.38+68*tracked;
    return {i,pts:m.pts,score:round(strength*clamp(cadence/dt,.55,1.45),3),change:round(m.value),
      accent:round(accent),tracked:tracked==null?null:round(tracked)};
  });
}

// Ordered edit alignment. Permit a miss and an extra burst in the same clip,
// instead of always forcing the expected number of swings onto noisy footage.
function align(expected,peaks,duration,floor){
  const n=expected.length,m=peaks.length;
  const dp=Array.from({length:n+1},()=>Array(m+1).fill(Infinity));
  const back=dp.map(row=>row.map(()=>''));dp[0][0]=0;
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    const put=(r,c,fee,op)=>{
      const cost=dp[i][j]+fee;
      if(cost<dp[r][c]){dp[r][c]=cost;back[r][c]=op}
    };
    if(j<m)put(i,j+1,peaks[j].score>=floor?.65:.2,'extra');
    if(i<n)put(i+1,j,1.12,'missing');
    if(i<n&&j<m){
      const e=expected[i],p=peaks[j];
      const drift=e.phase==null?0:Math.abs(p.pts/duration-e.phase);
      const fee=drift/Math.max(.085,.20/duration)+.54*Math.max(0,1.5-p.score/floor);
      put(i+1,j+1,fee,'match');
    }
  }
  let i=n,j=m;
  const matches=[],extras=[],missing=[];
  while(i||j){
    const op=back[i][j];
    if(op==='extra')extras.unshift(peaks[--j]);
    else if(op==='missing'){missing.unshift({...expected[--i],number:i+1})}
    else {
      ensure(op==='match','Could not align intent','ALIGN');
      const e=expected[--i],peak=peaks[--j];
      matches.unshift({number:i+1,expected:e,peak,shiftSec:e.phase==null?null:round(peak.pts-e.phase*duration)});
    }
  }
  return {matches,extras,missing};
}
export function reviewIntent(plan,{take,profile,expectedHits,tracking=[],duration,minGap=.18,visualDistance}={}){
  const motion=plan.motion;
  ensure(motion?.length>=6&&motion.every((m,i)=>m.index===i&&Number.isFinite(m.value)&&Number.isFinite(m.pts)&&(!i||m.pts>motion[i-1].pts)),
    'Intent requires an untrimmed, display-order plan with PTS','INTENT');
  const rows=take?phases(take):null;
  const alignment=profile?alignProfile(profile,motion):null;
  const n=expectedHits??rows?.length??profile?.hits.length;
  ensure(!profile||profile.hits.length===n,'Profile hit count conflicts with intent','PROFILE');
  ensure(Number.isInteger(n)&&n>0&&n<=64&&(!rows||n===rows.length),'Supply 1–64 expected hit times or matching take.json','INTENT');
  ensure(Number.isFinite(minGap)&&minGap>=.04&&minGap<=2,'minGap must be .04–2 seconds','INTENT');
  duration=duration??plan.range.duration;
  ensure(Number.isFinite(duration)&&duration>motion.at(-1).pts,'Missing duration','INTENT');
  const scores=score(motion,tracking);
  const repeats=adjacentRepeats(motion,visualDistance);
  const floor=Math.max(9,quantile(scores.slice(1).map(s=>s.change),.75)*1.55);
  const candidates=[];
  for(const p of scores.slice(1).sort((a,b)=>b.score-a.score||a.i-b.i)){
    if(p.score<floor*.75)break;
    if(candidates.every(c=>Math.abs(c.pts-p.pts)>=minGap))
      candidates.push({...p,level:p.score>=floor?'burst':'weak'});
  }
  candidates.sort((a,b)=>a.i-b.i);
  const expected=rows??Array.from({length:n},()=>({phase:null}));
  const {matches,extras,missing}=align(expected,candidates,duration,floor);
  const indexAt=sec=>scores.reduce((a,b)=>Math.abs(b.pts-sec)<Math.abs(a.pts-sec)?b:a).i;
  const window=(kind,i,reason,extra={})=>({kind,i,reason,from:indexAt(scores[i].pts-.09),to:indexAt(scores[i].pts+.125),...extra});
  const windows=matches.map(({number,peak,expected:e,shiftSec})=>window(peak.level==='weak'?'weak':'candidate',peak.i,
    '第 '+number+' 次候选'+(e.phase==null?'':' · 预计 '+(e.phase*duration).toFixed(2)+' 秒')+(peak.level==='weak'?' · 信号偏弱':''),
    {number,shiftSec,templateFrame:e.f??null}));
  for(const p of extras)if(p.level==='burst')windows.push(window('extra',p.i,'额外峰值 · 可能是起手、回摆或多做了一次'));
  for(const m of missing){
    if(m.phase!=null)windows.push(window('missing',indexAt(m.phase*duration),'第 '+m.number+' 次附近未匹配到动作'));
  }
  for(let i=1;i<motion.length;i++){
    if(motion[i].pts-motion[i-1].pts>=5/24)windows.push(window('gap',i,'时间戳存在长间隔'));
  }
  if(alignment?.reliable){
    windows.length=0;
    for(const gap of alignment.gaps){
      if(gap.count<3&&!alignment.aligned.some(x=>x.i===null&&x.reference>=gap.start&&x.reference<=gap.end))continue;
      const added=gap.kind==='inserted',i=added?Math.floor((gap.start+gap.end)/2):gap.at;
      const reason=added?'多出一段 · 输入 I'+gap.start+'–'+gap.end:'缺少一段 · 样片 I'+gap.start+'–'+gap.end;
      windows.push(window(gap.kind,i,reason,added?{from:gap.start,to:gap.end}:{}));
    }
    for(const {i,number} of alignment.aligned)if(i!==null)
      windows.push(window('aligned',i,'第 '+number+' 次 · 样片映射，待确认',{number}));
    // Keep exceptional peaks outside mapped timings visible as secondary hints.
    for(const p of candidates.filter(x=>x.level==='burst')){
      if(!windows.some(w=>p.i>=w.from&&p.i<=w.to))windows.push(window('extra',p.i,'对齐窗口外的运动峰值'));
    }
    for(let i=1;i<motion.length;i++)if(motion[i].pts-motion[i-1].pts>=5/24)windows.push(window('gap',i,'时间戳存在长间隔'));
  }
  for(const gap of repeats){
    const {start,end,repeatOf,count}=gap;
    const reason='I'+start+'–'+end+' 与前段 I'+repeatOf+'–'+(start-1)+' 动作相近。请确认是否有意连击。';
    const mapped=windows.find(w=>w.kind==='inserted'&&w.from===start&&w.to===end);
    if(mapped){mapped.repeatOf=repeatOf;mapped.reason+='。'+reason}
    else windows.push(window('repeat',start+Math.floor((count-1)/2),reason,{from:start,to:end,repeatOf}));
  }
  windows.sort((a,b)=>a.i-b.i);
  const examined=new Set();
  for(const {from,to} of windows)for(let j=from;j<=to;j++)examined.add(j);
  const unlocated=alignment?!alignment.reliable:missing.some(m=>m.phase==null);
  return {schema:'dafeiyu/intent-1',status:'REVIEW_REQUIRED',expectedHits:n,mode:alignment?.reliable?'profile':take?'template':'count',alignment,
    signal:scores.some(x=>x.tracked!=null)?'tracking+pixels':'pixels',minGap,floor:round(floor),matches,missing,extras,candidates,
    windows,repeats,fullReview:unlocated||!matches.length,windowFrames:examined.size,totalFrames:scores.length,scores,
    selectedBeforeReview:plan.selected.source,autoDeleted:[],autoLocked:[]};
}
