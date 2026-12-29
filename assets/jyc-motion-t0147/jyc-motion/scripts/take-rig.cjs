'use strict';
const {assert}=require('./core.cjs');
const {point}=require('./take-core.cjs');
const add=([x,y],[u,v])=>[x+u,y+v],sub=([x,y],[u,v])=>[x-u,y-v];
const scale=([x,y],s)=>[x*s,y*s],mid=(a,b)=>scale(add(a,b),.5);
const clamp=(v,l)=>Math.min(l,Math.max(-l,v));
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];
function angle(p,a,b){
  const [x,y]=sub(p[b],p[a]);
  return Math.atan2(y,x);
}
// Transfer relative changes, not absolute angles, across drawings with
// different silhouettes. Only the illustrators' atlas, pins and layer order
// are reused. No destination samples, local rotations or foot tracks enter.
function retarget(t,skin){
  const first=t.rows[0].f;
  const rows=t.rows.map((e,i)=>{
    const view=skin.track[i].id,item=skin.items[view],u=item.pins,q=e.points,b=t.rows[item.at-first].points;
    const s=item.scale;
    assert(item.align==='feet'&&['A','B'].includes(e.hand),'cut poses require feet alignment and hand');
    for(const k of ['soleA','soleB','belt','neck','grip','tip'])assert(point(q[k]),'missing '+k+' at F'+e.f);
    const direction=(a,z,limit=15)=>{
      if(!q[a]||!q[z]||!b[a]||!b[z])return 0;
      const diff=angle(q,a,z)-angle(b,a,z);
      return clamp(Math.atan2(Math.sin(diff),Math.cos(diff))*180/Math.PI,limit);
    };
    const torso=direction('belt','neck',7)*.64,head=clamp(direction('chin','eye',6)-torso,5);
    // Older jyc/2 takes name the back cloth sweep rather than hem. Measure
    // the long hair from neck when they did not record a separate nape.
    const turn={torso,head,mane:direction(q.nape?'nape':'neck','curl',7)*.56,
      mantle:direction('neck',q.hem?'hem':'sweep',7)*.6,
      apron:direction('belt','flap',5)*.55};
    for(const side of ['A','B']){
      const upper=direction('shoulder'+side,'elbow'+side,25),arm=direction('elbow'+side,'wrist'+side,39);
      turn['upper'+side]=clamp((upper-torso)*.70,16);
      turn['arm'+side]=clamp((arm-upper)*.72,26);
      turn['plate'+side]=turn['upper'+side]*.48;
      turn['hand'+side]=clamp((direction('wrist'+side,'palm'+side,40)-arm)*.55,18);
    }
    const center=mid(q.soleA,q.soleB),from=mid(u.soleA,u.soleB);
    const correction=sub(sub(q.belt,center),sub(b.belt,mid(b.soleA,b.soleB)));
    const shift=scale(correction.map(d=>clamp(d,t.size[1]*.03)),.6);
    const [x,y]=add(add(sub(center,scale(from,s)),item.offset),shift);
    const feet=['soleA','soleB'].map(k=>add(add(center,scale(sub(u[k],from),s)),item.offset));
    return {view,x,y,feet,scale:s,side:e.hand,turn};
  });
  // Fit a stance per source planting interval. A single translation between
  // corresponding foot tracks also keeps the first and last pose identical.
  for(const [j,key] of ['soleA','soleB'].entries()){
    const x=t.rows.map(e=>e.points[key][0]),lo=Math.min(...x),hi=Math.max(...x),span=hi-lo;
    const buckets=[lo,hi].map(edge=>rows.flatMap((a,i)=>Math.abs(x[i]-edge)<.14*span?[a.feet[j][0]]:[]));
    const gain=span>t.size[1]*.07?Math.max(.8,Math.min(1.95,(median(buckets[1])-median(buckets[0]))/span)):1;
    const shift=median(rows.map((a,i)=>a.feet[j][0]-gain*x[i]));
    let start=0;
    for(let i=1;i<=rows.length;i++){
      if(i<rows.length&&t.rows[i].contact===t.rows[i-1].contact&&
        Math.hypot(...sub(t.rows[i].points[key],t.rows[i-1].points[key]))<.012*t.size[1]&&
        Math.hypot(...sub(t.rows[i].points[key],t.rows[start].points[key]))<.038*t.size[1])continue;
      const target=[median(x.slice(start,i))*gain+shift,median(rows.slice(start,i).map(a=>a.feet[j][1]))];
      for(let k=0;k<2;k++){
        const values=rows.slice(start,i).map(a=>a.feet[j][k]),limit=t.size[1]*(k?.022:.083);
        // Project the group target into the common reachable interval. If the
        // illustrations are too far apart, keep the residual slide visible.
        const left=Math.max(...values)-limit,right=Math.min(...values)+limit;
        const aim=left<=right?Math.min(right,Math.max(left,target[k])):(left+right)/2;
        for(let h=start;h<i;h++){
          const v=rows[h].feet[j][k];
          rows[h].feet[j][k]=v+clamp(aim-v,limit);
        }
      }
      start=i;
    }
    if(rows.length>1&&rows[0].view===rows.at(-1).view&&Math.hypot(...sub(t.rows[0].points[key],t.rows.at(-1).points[key]))<1){
      const end=rows.at(-1).feet[j],begin=rows[0].feet[j];
      if(Math.hypot(...sub(begin,end))<.028*t.size[1]){
        const shared=mid(begin,end);
        for(const a of rows)if(Math.min(Math.hypot(...sub(a.feet[j],begin)),Math.hypot(...sub(a.feet[j],end)))<1e-5)a.feet[j]=shared;
      }
    }
  }
  return {range:[first,t.rows.at(-1).f],samples:Object.fromEntries(rows.map((e,i)=>[first+i,e]))};
}
module.exports={retarget};
