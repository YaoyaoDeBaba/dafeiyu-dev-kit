'use strict';
// Offline timing pass for the calibrated 1112×834 running plate. The only public
// output is an indexed event sheet. Never give the maker these temporary sensors.
const W=1112, H=834;
function need(ok,msg){if(!ok)throw Error('events: '+msg)}
const mid=a=>a.sort((a,b)=>a-b)[a.length>>1];
const fg=(a,k)=>a[k+1]-Math.max(a[k],a[k+2])<=6;
function mae(a,b,x0,y0,x1,y1){
  let sum=0;
  for(let y=y0;y<y1;y++){
    const end=4*(W*y+x1);
    for(let k=4*(W*y+x0);k<end;k+=4)
      sum+=Math.abs(a[k]-b[k])+Math.abs(a[k+1]-b[k+1])+Math.abs(a[k+2]-b[k+2]);
  }
  return sum/(3*(x1-x0)*(y1-y0));
}
function plateau(a,b){
  // A still torso must not mask a moving wrist or foot. Compare to the
  // first pose of the run as well as the previous exposure to avoid drift.
  return a.contact===b.contact && mae(a.rgba,b.rgba,370,280,737,743)<=4 &&
    mae(a.rgba,b.rgba,410,550,721,743)<=6 &&
    mae(a.rgba,b.rgba,435,410,637,525)<=6 &&
    mae(a.rgba,b.rgba,495,155,750,350)<=6;
}
function sense({f,rgba:a}){
  let width=0,cx=null;
  for(let y=743;y<753;y++){
    let n=0;
    for(let x=390;x<740;x++){
      const k=(y*W+x)*4;
      n=fg(a,k)&&a[k+1]<86?n+1:0;
      if(n>width){width=n;cx=x-.5*(n-1)}
    }
  }
  // Median green gap between boots across several horizontal scan lines.
  // A collapse and reappearance is a candidate for a front/back change.
  const gaps=[];
  for(let y=646;y<=690;y+=4){
    let right=-1,gap=0;
    for(let x=420;x<=725;x++){
      if(!fg(a,(y*W+x)*4))continue;
      if(right>=0)gap=Math.max(gap,x-right-1);
      right=x
    }
    gaps.push(gap);
  }
  // Estimate lateral motion of the near hand and change of its principal
  // axis. Keep the middle mass of the skin cluster to reject gold trim.
  const pts=[];
  for(let y=420;y<=515;y++)for(let x=434;x<=632;x++){
    const i=(W*y+x)*4,r=a[i],g=a[i+1],b=a[i+2];
    if(r>=172&&g>107&&r-g>12&&b>95&&g-b<30)pts.push([x,y])
  }
  let hand=null;
  if(pts.length>=160){
    const xs=pts.map(p=>p[0]).sort((a,b)=>a-b),l=xs[xs.length>>2]-13,r=xs[(xs.length*3)>>2]+13;
    let n=0,mx=0,my=0,xx=0,yy=0,xy=0;
    for(const [x,y]of pts)if(x>=l&&x<=r){n++;mx+=x;my+=y;xx+=x*x;yy+=y*y;xy+=x*y}
    mx/=n;my/=n;xx-=n*mx*mx;yy-=n*my*my;xy-=n*mx*my;
    const coherence=Math.hypot(xx-yy,2*xy)/Math.max(1,xx+yy);
    hand={x:mx,y:my,axis:.5*Math.atan2(2*xy,xx-yy),coherence};
  }
  return {f,rgba:a,contact:width>=4,cx,width,gap:mid(gaps),hand,reasons:[]}
}
function add(s,reason){if(!s.reasons.includes(reason))s.reasons.push(reason)}
function turn(a,b){
  if(!a||!b||Math.min(a.coherence,b.coherence)<.07)return false;
  // A covariance axis is invariant to reversal: the angular distance is mod pi.
  return Math.abs(Math.cos(b.axis-a.axis))<Math.cos(48*Math.PI/180);
}
function nominate(nodes){
  const reasons={touchdown:8,liftoff:5,'last-support':3,'support-switch':15,
    'before-switch':12,crossing:9,'crossing-exit':2,'hand-turn':5,extreme:5,'hand-extreme':3};
  for(let i=0;i<nodes.length;i++){
    const s=nodes[i],p=nodes[i-1],q=nodes[i+1];
    if(!p)continue;
    if(!p.contact&&s.contact)add(s,'touchdown');
    if(p.contact&&!s.contact){add(p,'last-support');add(s,'liftoff')}
    // During treadmill support the heel normally moves to the left.
    // A rightward reset can exchange feet without a sampled airborne pose.
    if(p.contact&&s.contact&&s.cx-p.cx>42){add(p,'before-switch');add(s,'support-switch')}
    if(p.gap>12&&s.gap<=12)add(s,'crossing');
    if(p.gap<=12&&s.gap>12)add(s,'crossing-exit');
    if(turn(p.hand,s.hand))add(s,'hand-turn');
    if(q){
      if(s.gap>Math.max(p.gap,q.gap)+6||s.gap<Math.min(p.gap,q.gap)-12)add(s,'extreme');
      if(s.hand&&p.hand&&q.hand&&['x','y'].some(k=>{
        const a=s.hand[k]-p.hand[k],b=s.hand[k]-q.hand[k];
        return a*b>0&&Math.max(Math.abs(a),Math.abs(b))>6
      }))add(s,'hand-extreme');
    }
  }
  for(const n of nodes)n.weight=n.reasons.reduce((a,k)=>a+(reasons[k]||0),0);
}
// Between two exposures the interpolator starts on the *end* of a hold and
// terminates on the *start* of the next one. Minimise a score on that clock.
// Real-valued features are discarded here, never passed to pose construction.
function choose(nodes,n){
  const N=nodes.length,dp=Array.from({length:n+1},()=>Array(N).fill(Infinity)),
        route=Array.from({length:n+1},()=>Array(N).fill(-1));
  const cost=nodes.map((a,i)=>nodes.map((b,j)=>{
    if(j<=i)return Infinity;
    const span=b.first-a.last;
    let sum=8*(span-1)**2;
    for(let k=i+1;k<j;k++){
      const m=nodes[k];
      if(m.must)return Infinity;
      const t=(m.first-a.last)/span,error=(l,c,r,scale)=>((c-l-t*(r-l))/scale)**2;
      let loss=m.weight+error(a.gap,m.gap,b.gap,28);
      if(a.hand&&m.hand&&b.hand)loss+=error(a.hand.x,m.hand.x,b.hand.x,16)+error(a.hand.y,m.hand.y,b.hand.y,12);
      if(a.contact&&m.contact&&b.contact)loss+=error(a.cx,m.cx,b.cx,23);
      // Emphasise changes confined to the feet and forearm even if the hand sensor is absent.
      loss+=Math.max(0,mae(m.rgba,a.rgba,420,550,715,740)-mae(b.rgba,a.rgba,420,550,715,740))*.08;
      sum+=loss
    }
    return sum
  }));
  dp[1][0]=0;
  for(let k=2;k<=n;k++)for(let j=k-1;j<N;j++)for(let i=k-2;i<j;i++){
    const v=dp[k-1][i]+cost[i][j];
    if(v<dp[k][j]){dp[k][j]=v;route[k][j]=i}
  }
  need(Number.isFinite(dp[n][N-1]),'no feasible timing partition');
  const keys=[];
  for(let k=n,j=N-1;k>0;j=route[k--][j])keys.unshift(nodes[j].f);
  return keys;
}
function select(frames,{budget=10,manual=[]}={}){
  need(Array.isArray(frames)&&frames.length>=2,'supply an ordered step');
  need(Number.isInteger(budget)&&budget>=2,'key budget');
  for(const [i,p]of frames.entries()){
    need(Number.isInteger(p.f)&&p.f>=0&&(!i||p.f===frames[i-1].f+1),'consecutive native film frames');
    need(p.rgba instanceof Uint8Array&&p.rgba.length===W*H*4,'expected 1112x834 RGBA bytes')
  }
  const s=frames.map(sense),byNumber=new Map(s.map(t=>[t.f,t])),first=s[0],last=s.at(-1);
  need(Array.isArray(manual),'manual must be a list of {f,reason}');
  for(const e of manual){
    const p=byNumber.get(e.f);
    need(p&&typeof e.reason==='string'&&/^[a-z][a-z-]{0,39}$/.test(e.reason),'invalid registered event');
    p.manual=true;add(p,'manual');add(p,e.reason);
  }
  add(first,'start');add(last,'end');
  const nodes=[],runs=[];
  for(let i=0;i<s.length;){
    let j=i;
    while(j+1<s.length&&plateau(s[i],s[j+1])&&(j===i||plateau(s[j],s[j+1])))j++;
    const group=s.slice(i,j+1),priority=group.filter(t=>t.manual||t===first||t===last);
    need(priority.length<=1,'conflicting mandatory exposures within plateau '+s[i].f+'..'+s[j].f);
    const rep=priority[0]||s[i];
    if(j!==i){add(s[i],'held-from');add(s[j],'held-to')}
    rep.first=s[i].f;rep.last=s[j].f;rep.must=!!priority.length||j!==i;
    nodes.push(rep);runs.push({first:rep.first,last:rep.last,rep:rep.f});
    i=j+1;
  }
  const forced=nodes.filter(t=>t.must);
  need(forced.length<=budget,'required poses exceed budget '+budget+': '+forced.map(t=>t.f).join(','));
  nominate(nodes);
  const keys=choose(nodes,Math.min(nodes.length,budget)),keySet=new Set(keys);
  const holdout=s.filter(t=>!keySet.has(t.f)).map(t=>t.f);
  const repeats=holdout.filter(f=>runs.some(r=>r.first<=f&&r.last>=f&&r.first!==r.last));
  const novel=holdout.filter(f=>!repeats.includes(f));
  // Long intervals need a scalar clock. Collapse the lower body to a count of high-contrast changes,
  // then quantize phase to 1/16. Do not export positions, silhouettes, pixel counts or per-limb poses.
  const phase16={};
  for(let j=1;j<keys.length;j++){
    const a=nodes.findIndex(z=>z.f===keys[j-1]),b=nodes.findIndex(z=>z.f===keys[j]);
    if(b-a<2)continue;
    let sums=[0];
    for(let v=a;v<b;v++){
      const l=nodes[v].rgba,r=nodes[v+1].rgba;
      let energy=0;
      for(let y=521;y<740;y++)for(let x=380;x<727;x++){
        const k=4*(W*y+x)+1;if(Math.abs(l[k]-r[k])>85)energy++
      }
      sums.push(sums.at(-1)+Math.max(energy,900))
    }
    if(b-a===2&&Math.max(sums[1],sums[2]-sums[1])<1.75*Math.min(sums[1],sums[2]-sums[1]))continue;
    for(let k=1;k<b-a;k++){
      const code=Math.max(k,Math.min(16-(b-a-k),Math.round(16*sums[k]/sums.at(-1))));
      phase16[nodes[a+k].f]=Math.max(code,1+(phase16[nodes[a+k-1].f]||0))
    }
  }
  return {keys,holdout,runs,phase16,events:s.map(({f,contact,reasons})=>({f,contact,reasons})),repeats,novel}
}
module.exports={select};

