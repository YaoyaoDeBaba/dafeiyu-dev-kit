'use strict';
// Sample coordinates are in display pixels (top left, y down). Original frame
// numbers remain stable when a take is sliced or its exposure sheet is edited.
const assert = require('node:assert/strict');
const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const add = (a,b) => [a[0]+b[0], a[1]+b[1]];
const int = (n,min=0,max=1e6) => Number.isInteger(n) && n>=min && n<=max;
const validId = k => /^[\w.-]{1,64}$/.test(k) && !Object.hasOwn(Object.prototype,k);
const SCHEMA = 'dafeiyu/take-1';

function world(local, parents, angles={}) {
  const out = Object.create(null), rotations=Object.create(null), visiting = new Set();
  function get(k) {
    if (out[k]) return out[k];
    assert(validId(k) && point(local[k]) && Object.hasOwn(parents,k) && !visiting.has(k), 'invalid joint or parent cycle '+k);
    visiting.add(k);
    const parent=parents[k],origin=parent==null?[0,0]:get(parent);
    const angle=rotations[parent]??0,[x,y]=local[k];
    rotations[k]=angle+(angles[k]??0)*Math.PI/180;
    assert(Number.isFinite(rotations[k]),'invalid angle');
    const result=add(origin,[x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle)]);
    visiting.delete(k);
    return out[k]=result;
  }
  for (const k of Object.keys(local)) get(k);
  return out;
}

function normalize(p,hand) {
  const m={...p};
  m.belt ??= p.pelvis;
  m.neck ??= p.collar ?? p.nape;
  m.chin ??= p.jaw;
  m.grip ??= p['palm'+hand] ?? p['grip'+hand];
  for (const s of ['A','B']) {
    m['palm'+s] ??= p['grip'+s] ?? (s===hand ? m.grip : undefined);
    const toe=p['toe'+s], heel=p['heel'+s];
    if (toe) m['sole'+s] ??= heel ? [(heel[0]+toe[0])/2, Math.max(heel[1],toe[1])] : toe;
  }
  return Object.fromEntries(Object.entries(m).filter(([,v])=>v!==undefined));
}

// Three source formats. Never execute a player.js supplied next to an input.
function fromRig(r) {
  if (r.schema==='jyc/2') {
    assert(r.timeline.length===r.frames,'incomplete jyc/2 timeline');
    const cues=new Set(r.events||[]);
    return {type:'jyc/2',size:[r.width,r.height],fps:r.fps,rows:r.timeline.map((e,i)=>{
      const hand=e.hand??r.hand??null;
      return {f:e.f??i,key:e.key,hand,contact:e.contact??null,cue:cues.has(e.f??i),
        points:normalize({...e.local?world(e.local,r.parent,e.angles):r.views[e.key].points,...e.points},hand)};
    })};
  }
  if (r.format==='jyc-motion/B2') {
    const map={mount:'shoulderA',farMount:'shoulderB',elbow:'elbowA',farElbow:'elbowB',wrist:'wristA',farWrist:'wristB',
      palm:'palmA',hip:'hipA',mouth:'kneeA',mouthB:'kneeB',ankle:'ankleA',toe:'toeA'};
    const rows=[];
    for (const span of r.plan.runs) {
      // B2 writes a final sentinel which points back at the first pose.
      if (span.first>=r.take.cycle?.endExclusive) break;
      assert(int(span.first)&&int(span.last,span.first,span.first+4095),'invalid run exposure');
      const p={...r.keys[span.rep]};
      for(const [from,to] of Object.entries(map))p[to]=p[from];
      for(let f=span.first;f<=span.last&&f<(r.take.cycle?.endExclusive??Infinity);f++)rows.push({f,key:span.rep,hand:'B',contact:r.contacts?.[f]??null,points:normalize(p,'B')});
    }
    return {type:r.format,size:r.actor.size,fps:r.take.fps,rows};
  }
  if(Array.isArray(r.production)&&r.views&&r.display){
    const [w,h,x=0,y=0]=r.display;
    assert(r.frames===r.production.length,'incomplete production');
    return {type:'jyc/production',size:[w,h],fps:r.fps,rows:r.production.map(e=>{
      const v=r.views[e.pose];
      assert(v && (!v.handed||v.handed===e.channel),'hand mismatch F'+e.f);
      const points=Object.fromEntries(Object.entries(v.points).map(([k,a])=>[k,add(add(a,e.offsets?.[k]||[0,0]),[x,y])]));
      return {f:e.f,key:e.pose,hand:e.channel,contact:e.contact??null,hits:e.hits||[],
        fx:Object.entries(e.slots||{}).filter(([k,v])=>k.startsWith('fire_')&&v.attachment).map(([,v])=>v.attachment),
        points:normalize(points,e.channel)};
    })};
  }
  throw Error('expected jyc/2, jyc-motion/B2 or production/views/display');
}

function design(input){
  const rows=[];
  for(const [i,p] of input.poses.entries()){
    assert(int(p.ticks,1,4096-rows.length),'invalid pose duration');
    for(let j=0;j<p.ticks;j++)rows.push({f:rows.length,key:i,hand:p.hand??null,contact:p.contact??null,
      hits:j?[]:p.hits||[],cue:!j,label:j?'':p.label||'',points:normalize(p.points,p.hand)});
  }
  return {type:'authored',size:input.size,fps:input.fps,rows};
}

const weights={belt:2,neck:1.2,eye:1,chin:1,grip:3.5,tip:1.2,elbowA:1,elbowB:1,
  wristA:1.4,wristB:1.4,kneeA:1,kneeB:1,soleA:1.5,soleB:1.5};
function distance(a,b){
  let d=0,n=0;
  for (const [k,w] of Object.entries(weights)) {
    const p=a.points[k],q=b.points[k];
    if(!p||!q)continue;
    d+=w*((p[0]-q[0])**2+(p[1]-q[1])**2);
    n+=w;
  }
  return d/Math.max(n,1);
}
function checkRows({size,rows,fps}) {
  assert(point(size)&&size.every(x=>int(x,1,8192))&&size[0]*size[1]<=16777216,'bad stage');
  assert(Number.isFinite(fps)&&fps>0&&fps<=240,'bad fps');
  assert(Array.isArray(rows)&&int(rows.length,1,4096),'1–4096 samples required');
  rows.forEach((e,i)=>{
    assert(int(e.f)&&e.f===rows[0].f+i,'non-contiguous source at '+i);
    assert(['A','B',null,undefined].includes(e.hand),'bad hand F'+e.f);
    assert(e.contact==null||typeof e.contact==='string','bad contact');
    assert(e.hits==null||Array.isArray(e.hits)&&e.hits.every(x=>int(x)||typeof x==='string'&&x.length<=128),'invalid hits');
    assert(e.points && point(e.points.belt) && Object.entries(e.points).every(([k,a])=>validId(k)&&point(a)&&a.every(x=>Math.abs(x)<=1e6)), 'bad joints F'+e.f);
  });
}

// A held drawing is measured against the actual joints over its entire hold.
// Split at the largest reduction in squared displacement, never past a lock.
function choose(rows,locks,count){
  const chosen=new Set(locks);
  assert(int(count,chosen.size,rows.length),'pose budget must be '+chosen.size+'..'+rows.length+' (locked events included)');
  if(count===rows.length)return rows.map(e=>e.f);
  const first=rows[0].f;
  while(chosen.size<count){
    const ordered=[...chosen].sort((a,b)=>a-b).map(f=>f-first).concat(rows.length);
    let best=-Infinity,split;
    for(let i=1;i<ordered.length;i++){
      const l=ordered[i-1],r=ordered[i];
      // Suffix moments give the error of every possible held drawing in O(n).
      const sums={};let current=0;
      for(let j=r-1;j>l;j--){
        const p=rows[j].points;
        let cost=0,n=0;
        for(const [k,w] of Object.entries(weights)){
          if(!p[k])continue;
          const a=sums[k]??=[0,0,0,0], [x,y]=p[k];
          a[0]+=x;a[1]+=y;a[2]+=x*x+y*y;a[3]++;
          cost+=w*(a[2]-2*(a[0]*x+a[1]*y)+a[3]*(x*x+y*y));n+=w;
        }
        current+=distance(rows[l],rows[j]);
        const gain=current-cost/Math.max(n,1);
        if(gain>best){best=gain;split=j+first}
      }
    }
    chosen.add(split);
  }
  return [...chosen].sort((a,b)=>a-b);
}
function validate(t){
  assert(t.schema===SCHEMA,'invalid take schema');
  checkRows(t);
  const {rows,locks,sheet}=t,first=rows[0].f;
  assert(Array.isArray(sheet)&&sheet[0]?.f===first,'missing initial exposure');
  let duration=0;
  const frames=new Set();
  for(const [i,s] of sheet.entries()){
    assert(int(s.f,first,rows.at(-1).f)&&(!i||s.f>sheet[i-1].f)&&int(s.ticks,1,4096),'bad exposure');
    frames.add(s.f);duration+=s.ticks;
  }
  assert(duration<=32768 && Array.isArray(locks) && locks.every(f=>frames.has(f)), 'missing lock or excessive duration');
  for(const [i,e] of rows.entries()){
    if(i&&e.hand!==rows[i-1].hand)assert(frames.has(rows[i-1].f),'missing hand transition F'+(e.f-1));
    if(e.cue||e.hits?.length||i&&e.hand!==rows[i-1].hand||i&&e.contact!==rows[i-1].contact)
      assert(frames.has(e.f),'missing event F'+e.f);
  }
  return t;
}
function compile(source,options={}){
  checkRows(source);
  const {size,fps}=source, [start,end]=options.range??[source.rows[0].f,source.rows.at(-1).f];
  assert(int(start,source.rows[0].f)&&int(end,start,source.rows.at(-1).f),'invalid range');
  const rows=source.rows.filter(e=>e.f>=start&&e.f<=end).map(e=>({...e,hits:e.hits??[]}));
  const locks=new Set([start,...(options.locks??[])]);
  for(const [i,row] of rows.entries()){
    const prev=rows[i-1];
    if(row.hits.length||row.cue||prev&&(prev.hand!==row.hand||prev.contact!==row.contact))locks.add(row.f);
    if(prev&&prev.hand!==row.hand)locks.add(prev.f);
  }
  assert([...locks].every(f=>int(f,start,end)),'lock outside clip');
  const n=options.budget??Math.max(locks.size,new Set(rows.map(e=>e.key)).size);
  const keys=options.keys??choose(rows,locks,n);
  const sheet=keys.map((f,i)=>({f,ticks:(keys[i+1]??(end+1))-f}));
  return validate({schema:SCHEMA,name:options.name||'动作草稿',status:'preview',source:source.type,sourceSHA256:source.sha256,
    size,fps,rows,locks:[...locks].sort((a,b)=>a-b),sheet});
}

module.exports={fromRig,design,compile,validate,point,SCHEMA};
