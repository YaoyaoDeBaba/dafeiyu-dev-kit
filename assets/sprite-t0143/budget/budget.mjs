import {pair,cycle} from './movement.mjs';

export const version='1.0.0-rc.1';
export const defaults=Object.freeze({idle:24,walk:24,cast:24,attack:48});
const requireThat=(v,msg)=>{if(!v)throw new Error(msg)};

export function limits(action,requested,reason){
  requireThat(Object.hasOwn(defaults,action),'ACTION: idle | walk | cast | attack');
  const budget=defaults[action],count=requested??budget;
  requireThat(Number.isSafeInteger(count)&&count>=6&&count%6===0,'COUNT: expected a positive multiple of 6');
  requireThat(count===budget||typeof reason==='string'&&reason.trim(),'REASON: explain non-default count');
  return {action,budget,count,reason:reason?.trim()||'',loop:action!=='attack'};
}

// Monotone subsequence of approved frames. The cost follows the distributed
// planner's exposure targets. A hard edge never jumps over a protected event.
// Every original crop boundary must be attained to preserve the editor cell.
export function select({frames,count,required,ideal,coverage,edge,loop,clockFrames=frames,clockIdeal=ideal}){
  const n=frames.length,end=n-1,must=new Set([frames[0],frames[end],...required]);
  requireThat(count<=n,'NO_PADDING: insufficient approved frames');
  requireThat([...must].every(v=>frames.includes(v)),'EVENT_RANGE: missing approved frame');
  requireThat(must.size<=count,'EVENT_BUDGET: keep events, try '+(6*Math.ceil(must.size/6))+' or more');
  if(loop)requireThat(Number.isFinite(edge(end,0)),'SEAM: choose another verified cycle');
  requireThat(clockFrames.length===n&&clockFrames.every((v,i)=>Number.isFinite(v)&&(!i||v>clockFrames[i-1])),'CLOCK: invalid sample order');
  const span=clockFrames[end]-clockFrames[0],clock=i=>(clockFrames[i]-clockFrames[0])*(count-1)/span;
  const target=clockIdeal?.length===count?clockIdeal:Array.from({length:count},(_,k)=>clockFrames[0]+span*k/(count-1));
  const unit=span/(count-1);
  const start={idx:0,covered:coverage[0],cost:0,prev:null};
  let states=new Map([[start.covered,start]]);
  for(let k=1;k<count;k++){
    const next=new Map();
    for(const state of states.values()){
      const i=state.idx;
      for(let j=i+1;j<=n-count+k;j++){
        const drift=clock(j)-k;
        if(drift>3.5)break;
        if((k<count-1||j===end)&&drift>=-3.5){
          const through=edge(i,j);
          if(Number.isFinite(through)){
            const d=(clockFrames[j]-target[k])/unit;
            const cost=state.cost+through+d*d+(loop?.8:.14)*drift**2+
              8*Math.max(0,Math.abs(drift)-1.45)**2+.2*(clock(j)-clock(i)-1)**2;
            const covered=state.covered|coverage[j],key=16*j+covered;
            if(cost<(next.get(key)?.cost??Infinity))next.set(key,{idx:j,covered,cost,prev:state});
          }
        }
        if(must.has(frames[j]))break;
      }
    }
    states=next;
  }
  let best=states.get(16*end+15);
  requireThat(best,'NO_PATH: revise interval, events, crop or budget. Do not pad, relax gait, or omit a protected frame.');
  const picks=[];
  while(best){picks.push(best.idx);best=best.prev}
  return picks.reverse();
}

export function suggest({action,count,reason,keep=[],job,plan,layout,map,clean,cells}){
  const policy=limits(action,count,reason),loop=policy.loop;
  requireThat(job.fps===24&&job.mode===plan.mode&&(loop?job.mode==='loop':['attack','once'].includes(job.mode)),'MODE: require matching 24 fps motion type');
  requireThat(!loop||plan.loop?.valid&&plan.loop.selected?.ok&&!plan.loop.selected?.halfStride&&plan.loop.excludedReturn===plan.range.last+1,'LOOP_UNSAFE: verify a complete single cycle first');
  const frames=map.map(r=>r.source),n=frames.length;
  requireThat(n>=6&&map.length===plan.selected.count&&frames[0]===plan.range.first&&frames.at(-1)===plan.range.last&&
    frames.every((f,i)=>Number.isInteger(f)&&f===plan.selected.source[i]&&f===clean[i].index&&(i===0||f>frames[i-1])),'MAP: inconsistent or unordered baseline');
  const candidate=plan.candidates.find(c=>c.count===policy.count);
  const C=layout.crop;
  const coverage=clean.map(({box:b})=>+(b.x===C.x)+2*(b.y===C.y)+4*(b.x+b.w===C.x+C.w)+8*(b.y+b.h===C.y+C.h));
  const protectedFrames=[...new Set([...(job.events??[]),...keep])].sort((a,b)=>a-b);
  const memo=new Map(),walk=action==='walk';
  // Adjacent path length bounds exposure change. Penalize a near-still
  // pair in a single shot, e.g. two final settling frames, without moving
  // the end of the clip or discarding a marked contact.
  const traveled=[0];
  for(const sample of plan.motion.slice(1))traveled.push(traveled.at(-1)+sample.value);
  // Input I has gaps after cutting. Motion and budget clocks run on the
  // surviving timeline. A drawing marked avoid is still part of that clock.
  const indices=new Map(plan.motion.map((q,j)=>[q.index??plan.range.first+j,j]));
  const clock=f=>{
    const pos=indices.get(f);
    requireThat(pos!==undefined,'CLOCK: input absent from edited timeline');
    return plan.excluded?.length?plan.motion[pos].editedPts:f;
  };
  requireThat(!walk||Array.isArray(cells)&&cells.length===n&&cells.every(v=>Buffer.isBuffer(v)&&v.length===layout.cellWidth*layout.cellHeight*4),'WALK: need all straight RGBA8 cells');
  const edge=(i,j)=>{
    if(!walk){
      if(loop)return 0;
      if(memo.has(i*n+j))return memo.get(i*n+j);
      const a=indices.get(frames[i]),b=indices.get(frames[j]),pathLength=traveled[b]-traveled[a];
      let loss=0;
      for(let k=a+1;k<b;k++){
        const near=Math.min(traveled[k]-traveled[a],traveled[b]-traveled[k]);
        loss+=(near/Math.max(.001,plan.thresholds.scale))**1.7;
      }
      const score=12*Math.max(0,1-pathLength/Math.max(.001,plan.thresholds.dup))**2+4*loss;
      memo.set(i*n+j,score);
      return score;
    }
    const key=i*n+j;
    if(!memo.has(key)){
      const a=pair(cells[i],cells[j],layout,job.height);
      const penalty=6*Math.max(0,a.full.fraction-.17)**2+2*Math.max(0,a.shoe.fraction-.22)**2;
      memo.set(key,a.stall?Infinity:penalty*10);
    }
    return memo.get(key);
  };
  const picks=select({frames,count:policy.count,required:protectedFrames,clockFrames:frames.map(clock),
    clockIdeal:candidate?.source.map(clock),coverage,edge,loop});
  const source=picks.map(i=>frames[i]);
  const gait=walk?cycle(picks.map(i=>cells[i]),source,layout,job.height):null;
  requireThat(!walk||gait.stalls===0,'WALK: unresolved gait');
  // The two endpoints are already mandatory in 0.1.2. Preserve any
  // explicit endpoint event. Keep event semantics separate from sample locks.
  const events=source.filter((v,i)=>i>0&&i<source.length-1||protectedFrames.includes(v));
  return {job:{...job,count:policy.count,events},report:{version,...policy,prior:n,source,protectedFrames,
    dropped:frames.filter(f=>!source.includes(f)),baselineProposal:candidate??null,gait}};
}
