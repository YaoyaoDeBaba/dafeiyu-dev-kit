import {ensure,quantile,round} from './lib/base.mjs';

// Align a reviewed movement profile to a new take. The reference holds only
// low-dimensional measurements and source indices, never the target artwork.
function features(rows){
  ensure(Array.isArray(rows)&&rows.length>=6&&rows.length<=1600&&rows.every((m,i)=>m.index===i&&
    ['pts','value','legs','area','x','y','occupancyArea'].every(k=>Number.isFinite(m[k]))&&(!i||rows[i-1].pts<m.pts)),
    'Profile requires untrimmed T0143 motion with consecutive ids','PROFILE');
  const z=(key,minimum)=>Math.max(minimum,quantile(rows.map(r=>r[key]),.9));
  const v=z('value',5),legs=z('legs',6),area=z('area',.005),occ=z('occupancyArea',.05);
  return rows.map(m=>[m.value/v,m.legs/legs,Math.min(2,m.area/area),m.x,m.y,m.occupancyArea/occ]);
}
const weights=[.52,.25,.12,1.18,1.18,.35];
function distance(a,b){
  let cost=0;
  for(let i=0;i<weights.length;i++){
    if((i===3||i===4)&&Math.min(a[2],b[2])<.1)continue;
    cost+=weights[i]*Math.min(1,Math.abs(a[i]-b[i]));
  }
  return cost;
}
// Cold start: search adjacent, equal-length moving runs in this clip. The
// first delta can be different at the splice. Prefix sums keep this O(n²).
// A repeat is evidence for review; intentional combos can repeat too.
export function adjacentRepeats(motion,visualDistance){
  if(motion.length<12||!motion.every(m=>['legs','area','x','y','occupancyArea'].every(k=>Number.isFinite(m[k]))))return [];
  const a=features(motion),n=a.length,rows=[];
  const signal=motion.map(q=>q.value);
  const sum=new Float64Array(n+1),sq=new Float64Array(n+1),active=new Int32Array(n+1);
  for(let i=0;i<n;i++){
    const v=signal[i];sum[i+1]=sum[i]+v;sq[i+1]=sq[i]+v*v;active[i+1]=active[i]+(v>=8);
  }
  const prefix=new Float64Array(n+1);
  for(let k=6;k<=Math.floor(n/2);k++){
    prefix[k]=0;
    for(let j=k;j<n;j++)prefix[j+1]=prefix[j]+distance(a[j-k],a[j]);
    let local;
    for(let j=k;j+k<=n;j++){
      const end=j+k,dt=motion[j].pts-motion[j-k].pts;
      if(dt<.18||active[end]-active[j+1]<Math.max(2,k*.18))continue;
      const mean=(sum[end]-sum[j+1])/(k-1),variance=(sq[end]-sq[j+1])/(k-1)-mean*mean;
      if(variance<Math.max(4,.0144*mean*mean))continue;
      const err=(prefix[end]-prefix[j+1])/(k-1);
      if(err>.05)continue;
      const duration=motion[end-1].pts-motion[j].pts,previous=motion[j-1].pts-motion[j-k].pts;
      if(Math.abs(duration-previous)>.1*dt)continue;
      if(local&&local.end>=j&&local.err<=err+1e-7)continue;
      if(local&&local.end>=j)rows.pop();
      local={start:j,end:end-1,repeatOf:j-k,count:k,err};rows.push(local);
    }
  }
  const out=[];
  for(const q of rows.sort((a,b)=>b.count/(1+35*b.err)-a.count/(1+35*a.err)).slice(0,80)){
    if(out.some(r=>r.start<=q.end&&q.start<=r.end))continue;
    if(visualDistance){
      const d=[];
      for(let i=0;i<6;i++){
        const offset=Math.round(i*(q.count-1)/5);
        d.push(visualDistance(q.start+offset,q.repeatOf+offset));
      }
      if(quantile(d,.5)>3.5||Math.max(...d)>8)continue;
      q.medianDelta=round(quantile(d,.5));
    }
    out.push({...q,err:round(q.err)});
    if(out.length>=16)break;
  }
  return out.sort((a,b)=>a.start-b.start);
}

export function alignProfile(ref,query){
  ensure(ref?.schema==='dafeiyu/profile-1'&&Array.isArray(ref.hits)&&ref.hits.length>0&&ref.hits.length<=64&&
    ref.hits.every((h,i)=>Number.isInteger(h)&&!!ref.motion?.[h]&&(!i||h>ref.hits[i-1])),'Supply sorted hit indices in a reviewed profile','PROFILE');
  const a=features(ref.motion),b=features(query),n=a.length,m=b.length;
  const penalty=.39,open=.56;
  const path=new Uint8Array((n+1)*(m+1));
  let prev=new Float64Array(m+1);
  for(let j=1;j<=m;j++){prev[j]=open+j*penalty;path[j]=2}
  for(let i=1;i<=n;i++){
    const cur=new Float64Array(m+1),base=i*(m+1);
    cur[0]=open+i*penalty;path[base]=1;
    for(let j=1;j<=m;j++){
      // Diagonal is a measurement match. Vertical consumes only reference
      // material, horizontal only new material. Mild penalty for opening a gap.
      const match=prev[j-1]+distance(a[i-1],b[j-1]);
      const drop=prev[j]+penalty+(path[base+j-m-1]===1?0:open);
      const extra=cur[j-1]+penalty+(path[base+j-1]===2?0:open);
      cur[j]=Math.min(match,drop,extra);
      path[base+j]=cur[j]===match?0:cur[j]===drop?1:2;
    }
    prev=cur;
  }
  let i=n,j=m;
  const gaps=[],map=Array(n).fill(null),errors=[];
  while(i||j){
    const op=path[i*(m+1)+j];
    if(!op){map[--i]=--j;errors.push(distance(a[i],b[j]));continue}
    const endI=i,endJ=j;
    while((i||j)&&path[i*(m+1)+j]===op){if(op===1)i--;else j--}
    const start=op===1?i:j,end=(op===1?endI:endJ)-1;
    gaps.unshift({kind:op===1?'omitted':'inserted',start,end,at:Math.min(j,m-1),count:end-start+1});
  }
  // Repeating a complete stroke makes either copy a valid alignment. Prefer
  // preserving the first copy if we can actually see the adjacent repetition.
  // Compare only the interiors because the splice changes the first delta.
  for(const gap of gaps){
    if(gap.kind!=='inserted'||gap.count<6)continue;
    const k=gap.count;
    let best=Infinity,cut=gap.start;
    for(let start=Math.max(k,gap.start-3);start<=Math.min(m-k,gap.start+3);start++){
      let loss=0;
      for(let t=1;t<k;t++)loss+=distance(b[start+t],b[start+t-k]);
      loss/=(k-1);
      if(loss<best-1e-5){best=loss;cut=start}
    }
    if(best>.065)continue;
    const delta=cut-gap.start;
    const changes=[];
    for(let t=0;t<Math.abs(delta);t++){
      const from=delta>0?gap.end+1+t:gap.start-1-t,idx=map.indexOf(from);
      if(idx<0)break;
      const to=from-(delta>0?k:-k);
      if(distance(a[idx],b[to])>distance(a[idx],b[from])+.12)break;
      changes.push([idx,to]);
    }
    if(changes.length!==Math.abs(delta))continue;
    for(const [idx,to] of changes)map[idx]=to;
    gap.rawStart=gap.start;gap.start=gap.at=cut;gap.end=cut+k-1;gap.repeatOf=cut-k;
  }
  const cost=round(prev[m]/Math.max(m,n)),coverage=errors.length/Math.max(n,m);
  const reliable=cost<.47&&coverage>=.58&&quantile(errors,.5)<.40;
  const aligned=ref.hits.map((h,k)=>({number:k+1,reference:h,i:map[h]}));
  return {cost,coverage:round(coverage),reliable,map,gaps,aligned,referenceSHA256:ref.sourceSHA256};
}
