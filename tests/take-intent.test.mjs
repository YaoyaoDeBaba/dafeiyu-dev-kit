import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {alignProfile,adjacentRepeats} from '../assets/sprite-t0143/align-intent.mjs';
import {reviewIntent,phases} from '../assets/sprite-t0143/intent.mjs';
import {schedule,sketch,decisionTrace} from '../assets/sprite-t0143/timeline.mjs';
import {normalize} from '../assets/sprite-t0143/pipeline.mjs';
import {suggest} from '../assets/sprite-t0143/budget/budget.mjs';
import core from '../assets/jyc-motion-t0147/jyc-motion/scripts/take-core.cjs';
import bind from '../assets/jyc-motion-t0147/jyc-motion/scripts/take-bind.cjs';
import rig from '../assets/jyc-motion-t0147/jyc-motion/scripts/take-rig.cjs';

const root=fileURLToPath(new URL('../assets/jyc-motion-t0147/',import.meta.url));
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const example=id=>JSON.parse(read('examples/'+id+'/original/rig/jyc-'+id+'.json'));
const source=core.fromRig(example('attack')),t=core.compile(source,{budget:32});
const runtime=vm.runInNewContext(read('jyc-motion/assets/take-player.js')+'\n;createTakePlayer');
const actor=runtime({take:t},{});

test('take / original production coordinates match bundled player at all 96 frames',()=>{
  const input=example('attack'),s=JSON.parse(read('examples/attack/original/rig/attack-source.json'));
  const build=vm.runInNewContext(read('jyc-motion/assets/wardrobe/attack.js')+'\n;buildAttack');
  const rt=build(input,s);
  for(const e of t.rows){
    const z=rt.pose(e.f);
    for(const [key,[x,y]] of Object.entries(z.b)){
      const p=e.points[key];assert.ok(Math.hypot(x+rt.x0-p[0],y+rt.y0-p[1])<1e-6,key+' F'+e.f);
    }
  }
  assert.equal(t.sheet.length,32);
  assert.equal(t.sheet.reduce((n,s)=>n+s.ticks,0),96);
  assert.deepEqual(phases(t).map(e=>e.f),[24,46,58,70]);
  assert.deepEqual(Array.from(actor.events(t.sheet),z=>z.tick),[10,24,46,58,70,82]);
  for(let i=0;i<96;i++)assert.equal(actor.sample(t.sheet,i,true).row.f,i);
  const slow=structuredClone(t.sheet);slow[0].ticks+=5;
  assert.deepEqual(Array.from(actor.events(slow),z=>z.tick),[15,29,51,63,75,87]);
  assert.throws(()=>actor.sample(slow,-1));
  const focus=structuredClone(t.sheet.slice(0,5)),f=focus.at(-1).f;
  focus.at(-1).ticks=8;
  const last=focus.reduce((n,q)=>n+q.ticks,0)-1;
  assert.ok(actor.sample(focus,last,true).row.f<t.sheet[5].f);
  assert.equal(actor.sample(focus,last,false).row.f,f);
});

test('take / group similar drawing requests, check the library first and respect manual corrections',()=>{
  const take={size:[500,500],fps:24,rows:[0,120,122,120,120,240,0,15,0].map((dx,i)=>({
    f:i+57,hand:'A',points:{belt:[200,220],grip:[220+dx,100]},hits:i===3?[1]:[]
  }))};
  const skin={name:'Trial',items:{rest:{at:57},up:{at:62}},track:take.rows.map((q,i)=>({
    id:i===5?'up':'rest',method:i===7?'override':'matched',errorPx:[0,120,122,120,120,0,0,999,40][i]
  }))};
  const before=JSON.stringify(skin),r=bind.match.repairs(take,skin);
  assert.deepEqual(r.targets,[58,59,60,61]);assert.deepEqual(r.manual,[64]);
  assert.deepEqual(r.cards.map(x=>x.frames),[[58,59],[60,61]]);
  assert.deepEqual(r.cards.map(x=>x.at),[58,60]);
  assert.equal(r.reuse[0].f,65);assert.equal(r.reuse[0].to,'rest');
  assert.equal(JSON.stringify(skin),before);
  take.rows[2].contact='A';
  assert.deepEqual(bind.match.repairs(take,skin).cards.map(x=>x.frames),[[58],[59],[60,61]]);
});

test('take / clip bounds and authored holds, locked hits cannot disappear',()=>{
  const cut=core.compile(source,{range:[14,26],budget:6});
  assert.deepEqual(cut.sheet.map(q=>q.f),[14,18,20,21,22,24]);
  assert.equal(phases(cut)[0].tick,10);
  assert.throws(()=>core.compile(source,{budget:2}),/budget/);
  assert.throws(()=>core.compile(source,{range:[0,96]}),/range/);
  assert.throws(()=>core.compile(source,{range:[0,4],locks:[10]}),/lock/);
  assert.throws(()=>core.compile(source,{keys:[0,10,46]}),/lock/);
  const a=core.design({size:[120,120],fps:30,poses:[{ticks:3,points:{belt:[35,40]}},{ticks:2,hits:[1],points:{belt:[40,55]}}]});
  const b=core.compile(a);assert.deepEqual(b.sheet,[{f:0,ticks:3},{f:3,ticks:2}]);
  assert.equal(phases(b)[0].phase,.6);
  b.sheet[1].ticks=-1;assert.throws(()=>core.validate(b));
});

test('take / B2 excludes sentinel, preserves contacts',()=>{
  const b=core.compile(core.fromRig(example('run')));
  assert.deepEqual([b.rows[0].f,b.rows.at(-1).f,b.rows.length,b.sheet.length],[57,74,18,15]);
  assert.deepEqual(b.locks,[57,58,64,67,73]);
});
test('take / jyc/2 parent rotations, explicit pin, and cycle rejection',()=>{
  const base={schema:'jyc/2',width:80,height:80,fps:24,frames:1,parent:{belt:null,neck:'belt',eye:'neck'},
    timeline:[{key:0,local:{belt:[1,1],neck:[2,0],eye:[0,3]},angles:{belt:90},points:{eye:[6,4]}}]};
  const r=core.fromRig(base).rows[0];
  assert.ok(Math.hypot(r.points.neck[0]-1,r.points.neck[1]-3)<1e-7);
  assert.deepEqual(r.points.eye,[6,4]);
  base.parent.belt='eye';assert.throws(()=>core.fromRig(base),/cycle/);
});
test('take / costume transfer uses only available compatible views and follows grip',()=>{
  const items={a:{at:14},b:{at:0}};
  const track=bind.match(t,items);
  for(const e of t.rows)assert.equal(track[e.f].id,e.hand.toLowerCase());
  assert.throws(()=>bind.match(t,items,{use:{15:'b'}}),/hand/);
  assert.throws(()=>bind.match(t,{a:items.a}),/hand/);
  const pins={soleA:[0,0],soleB:[100,0],gripA:[0,-70],gripB:[95,-100]};
  for(const item of Object.values(items))Object.assign(item,{align:'feet',scale:1,pins,offset:[0,0]});
  const s={items,track,slots:[]},row=t.rows[24],points=actor.resolve(s,row).points;
  for(let i=0;i<2;i++)assert.equal(points.tip[i]-points.grip[i],row.points.tip[i]-row.points.grip[i]);
  const rebound=rig.retarget(t,s);
  assert.deepEqual(rebound.range,[0,95]);
  assert.ok(Object.values(rebound.samples).every(e=>Object.values(e.turn).every(Number.isFinite)));
});

test('take / shared PNG sheet uses per-cell pins, drawing region and checked bounds',ctx=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'take-sheet-'));
  ctx.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const png=Buffer.alloc(32);
  png.write('89504e470d0a1a0a',0,'hex');png.write('IHDR',12);png.writeUInt32BE(160,16);png.writeUInt32BE(90,20);
  fs.writeFileSync(path.join(dir,'a.png'),png);
  const target=path.join(dir,'skin.json'),assets={};
  const make=rect=>{
    const base={file:'a.png',align:'belt',pins:{belt:[22,50]},scale:2};
    fs.writeFileSync(target,JSON.stringify({poses:{a:{...base,at:14,rect},b:{...base,at:0,rect:[0,0,80,90]}}}));
    return bind.outfit(target,t,assets);
  };
  const sheet=make([80,0,80,90]);
  assert.equal(Object.keys(assets).length,1);
  let args;
  const z=actor.draw({save(){},restore(){},translate(){},scale(){},drawImage(img,...a){args=a}},sheet,t.rows[14]);
  assert.deepEqual(args,[80,0,80,90,0,0,80,90]);
  assert.deepEqual(Array.from(z.points.belt),t.rows[14].points.belt);
  for(const rect of [[80,0,81,90],[0,0,80,0],[-1,0,15,40],[0,0,1.5,20],true])assert.throws(()=>make(rect),/rectangle/);
  const layer={file:'a.png',grid:[2,2],regions:[{source:[1,2,30,20],target:[0,1,14,12]}],frames:{14:3}};
  const withLayer=v=>{
    fs.writeFileSync(target,JSON.stringify({poses:{a:{at:14,file:'a.png',overlays:[v]},b:{at:0,file:'a.png'}}}));
    return bind.outfit(target,t,assets).items.a;
  };
  assert.deepEqual(withLayer(layer).overlays[0].cell,[80,45]);
  for(const fix of [{frames:{14:4}},{frames:{96:0}},{grid:[3,3]},{feather:.9},{regions:[{...layer.regions[0],source:[2,2,79,20]}]}]){
    assert.throws(()=>withLayer({...layer,...fix}),/overlay/);
  }
});

const row=(value,index)=>({value,index,pts:index/24,area:.01,x:.5,y:.5,legs:value,occupancyArea:.2});
const motion=Array.from({length:96},(_,i)=>row([24,46,58,70].includes(i)?50:1,i));
const plan={motion,range:{duration:4},selected:{source:[0,95]}};
test('intent / template and count provide suggestions without changing locks or deleting anything',()=>{
  const before=JSON.stringify(plan);
  for(const opts of [{take:t},{expectedHits:4}]){
    const r=reviewIntent(plan,opts);
    assert.deepEqual(r.matches.map(x=>x.peak.i),[24,46,58,70]);assert.equal(r.status,'REVIEW_REQUIRED');
    assert.deepEqual(r.autoDeleted,[]);assert.deepEqual(r.autoLocked,[]);
    assert.equal(JSON.stringify(plan),before);
  }
  assert.throws(()=>reviewIntent(plan,{expectedHits:3,take:t}));
  const absent=reviewIntent({...plan,motion:motion.map(m=>({...m,value:.1}))},{expectedHits:4});
  assert.equal(absent.fullReview,true);assert.equal(absent.missing.length,4);
  assert.throws(()=>reviewIntent(plan,{expectedHits:0}));
  const plus=structuredClone(plan);plus.motion[84].value=66;
  assert.ok(reviewIntent(plus,{take:t}).windows.some(w=>w.kind==='extra'));
});
test('intent / joint tracking is optional, low confidence is ignored',()=>{
  const tracking=[20,21].map(i=>({i,tip:[i===20?1:-1,0],grip:[0,0],confidence:.3}));
  assert.equal(reviewIntent(plan,{expectedHits:4,tracking}).signal,'pixels');
  tracking.forEach(x=>x.confidence=1);
  assert.equal(reviewIntent(plan,{expectedHits:4,tracking}).signal,'tracking+pixels');
  tracking[0].i=21;assert.throws(()=>reviewIntent(plan,{expectedHits:4,tracking}),/track/);
});
test('intent / moving repeat without reference, stillness and visual veto',()=>{
  const part=[13,1,18,80,2,6,40,18,12,32].map((v,i)=>row(v,i));
  const motion=[...part,...part].map((v,i)=>({...v,pts:i/24,index:i}));
  motion[10].value=29;
  const r=reviewIntent({motion,range:{duration:20/24},selected:{source:[0,19]}},{expectedHits:2,visualDistance:()=>.5});
  const duplicate=r.windows.find(w=>w.kind==='repeat');
  assert.deepEqual([duplicate.repeatOf,duplicate.from,duplicate.to],[0,10,19]);
  assert.deepEqual(r.autoDeleted,[]);
  assert.deepEqual(adjacentRepeats(motion,()=>50),[]);
  for(const level of [0,25])assert.deepEqual(adjacentRepeats(motion.map(m=>({...m,value:level}))),[]);
});
test('profile / inserted, missing and unrelated actions',()=>{
  const orig=Array.from({length:80},(_,i)=>({...row(15+14*Math.sin(i*2.32),i),x:i%3===0?.8:.24,y:i/80}));
  const profile={schema:'dafeiyu/profile-1',motion:orig,hits:[10,28,52,68]};
  const scan=frames=>alignProfile(profile,frames.map((q,i)=>({...q,pts:i/24,index:i})));
  const more=scan([...orig.slice(0,40),...Array.from({length:14},(_,i)=>({...row(140,i),x:0,y:0})),...orig.slice(40)]);
  assert.equal(more.reliable,true);assert.deepEqual(more.aligned.map(a=>a.i),[10,28,66,82]);
  assert.ok(more.gaps.some(g=>g.kind==='inserted'&&g.start===40&&g.end===53));
  const less=scan([...orig.slice(0,20),...orig.slice(34)]);
  assert.equal(less.aligned[1].i,null);assert.ok(less.gaps.some(g=>g.kind==='omitted'));
  assert.equal(scan(orig.map(x=>({...x,value:0,x:0,y:1}))).reliable,false);
});
test('T0143 / reviewed exclusions skip energy and time, preserve original frame numbers and PTS',()=>{
  const frames=Array.from({length:24},(_,index)=>sketch({width:8,height:8,rgba:Buffer.alloc(8*8*4,index*9),index,pts:index/24}));
  const meta={sha256:'a'.repeat(64),n:24,pts:frames.map(f=>f.pts),duration:1};
  const job={sourceSHA256:meta.sha256,mode:'attack',events:[4,15],count:12,exclude:[6,7,8,9,10,11]};
  const p=schedule(frames,meta,job);
  assert.equal(p.range.duration,.75);assert.equal(p.removedSeconds,.25);
  for(const i of job.events)assert.ok(p.selected.source.includes(i));
  assert.ok(p.selected.source.every((i,j)=>!job.exclude.includes(i)&&p.selected.pts[j]===meta.pts[i]));
  assert.ok(Math.abs(p.selected.editedPts.at(-1)-(23/24-.25))<.00001);
  for(const change of [{events:[6]},{sourceSHA256:'x'},{exclude:[31]},{count:24}])
    assert.throws(()=>schedule(frames,meta,{...job,...change}));
  const actual=normalize({...job,input:'in.mp4'});assert.deepEqual(actual.exclude,job.exclude);
  const originalByInput=frames.map((_,i)=>i!==15?i+30:null);
  const review={expectedHits:1,hits:[15],originalByInput};
  const reviewed=normalize({...job,input:'in.mp4',review});
  const plan=schedule(frames,meta,reviewed),trace=decisionTrace(reviewed,plan,meta);
  const kept=trace.inputs.find(r=>r.i===4),hit=trace.inputs.find(r=>r.i===15);
  assert.deepEqual([kept.f,kept.decision,hit.f,hit.decision],[34,'keep',null,'hit']);
  assert.equal(hit.pts-hit.editedPts,.25);
  assert.throws(()=>decisionTrace(reviewed,plan,{...meta,n:42}),/decoded/);
  assert.throws(()=>normalize({...reviewed,review:{...review,hits:[5]}}),/sorted/);
  assert.throws(()=>normalize({...reviewed,review:{...review,originalByInput:[-1]}}),/frame table/);
  for(const change of [{sourceSHA256:undefined},{mode:'loop'},{events:[7]},{exclude:[9,9]}])
    assert.throws(()=>normalize({...job,input:'in.mp4',...change}));
});

test('T0143 / avoid skips pictures without cutting duration or allowing event conflicts',()=>{
  const frames=Array.from({length:42},(_,index)=>sketch({width:8,height:8,rgba:Buffer.alloc(256,index*6),index,pts:index/24}));
  const meta={sha256:'c'.repeat(64),n:42,pts:frames.map(f=>f.pts),duration:42/24};
  const job=normalize({input:'x.mp4',mode:'attack',count:18,sourceSHA256:meta.sha256,events:[2,32],
    exclude:[4,5,6,7,8,9],avoid:[12,13,14,15,16,17,18,19],review:{expectedHits:1,hits:[32]}});
  const p=schedule(frames,meta,job),t=decisionTrace(job,p,meta);
  assert.equal(p.range.duration,1.5);assert.equal(p.motion.length,36);assert.equal(p.usableFrames,28);
  assert.equal(p.removedSeconds,.25);assert.deepEqual(t.avoided,job.avoid);
  assert.ok(p.warnings.includes('MANUAL_AVOID')&&p.selected.maxGap>=9);
  assert.ok(t.inputs.every(x=>!job.avoid.includes(x.i)&&!job.exclude.includes(x.i)));
  assert.ok(t.inputs.some(x=>x.i===32&&x.decision==='hit'&&Math.abs(x.editedPts-26/24)<1e-6));
  assert.ok(p.candidates.every(c=>c.source.every(f=>!job.avoid.includes(f))));
  for(const avoid of [[0],[41],[42],[2],[5],[10,10]])assert.throws(()=>schedule(frames,meta,{...job,avoid}));
  for(const avoid of [[32],[4],[-1],[12,12],['7']])assert.throws(()=>normalize({...job,avoid}));
  assert.throws(()=>schedule(frames,meta,{...job,count:30}));
});

test('T0143 budget / optional re-budgeting uses the edited clock across a large source cut',()=>{
  const frames=Array.from({length:24},(_,i)=>i+(i>=12?70:0));
  const crop={x:0,y:0,w:10,h:11},job={mode:'attack',fps:24,events:[3,84],exclude:Array.from({length:70},(_,i)=>12+i)};
  const spec={job,action:'attack',count:12,reason:'shorter',layout:{crop},map:frames.map(source=>({source})),clean:frames.map(index=>({index,box:crop})),
    plan:{mode:'attack',excluded:job.exclude,range:{first:0,last:93},selected:{source:frames,count:24},thresholds:{scale:2,dup:1},
      candidates:[],motion:frames.map((index,n)=>({index,editedPts:n/24,value:2}))}};
  const result=suggest(spec);
  assert.equal(result.report.source.length,12);
  for(const f of job.events)assert.ok(result.report.source.includes(f));
  assert.ok(result.report.source.every(f=>!job.exclude.includes(f)));
  spec.plan.motion.splice(13,1);
  assert.throws(()=>suggest(spec),/CLOCK/);
});
