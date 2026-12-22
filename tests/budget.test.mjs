import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import {limits,select,suggest} from '../assets/sprite-t0143/budget/budget.mjs';
import {cycle,pair} from '../assets/sprite-t0143/budget/movement.mjs';
import {safeData,alphaBounds,matchProof,within,makeWorkbench} from '../assets/sprite-t0143/budget/workbench.mjs';

const here=fs.realpathSync(path.dirname(fileURLToPath(import.meta.url)));
const frames=Array.from({length:12},(_,i)=>i);
const params={frames,count:6,required:[6],ideal:[0,2,4,6,8,11],coverage:frames.map(()=>15),edge:()=>0,loop:true};
test('presets for four motion types',()=>{
 for(const k of ['idle','walk','cast'])assert.deepEqual([limits(k).count,limits(k).loop],[24,true]);
 assert.equal(limits('attack').count,48);assert.equal(limits('attack').loop,false);
 assert.throws(()=>limits('other'),/ACTION/);
});
test('six-frame increment, rationale and a non-padded timeline',()=>{
 assert.throws(()=>limits('idle',25,'complex'),/COUNT/);
 assert.throws(()=>limits('cast',30),/REASON/);
 assert.equal(limits('cast',30,'long spell').reason,'long spell');
 assert.throws(()=>select({...params,count:18}),/NO_PADDING/);
});
test('strict order and protected hit',()=>{
 assert.deepEqual(select(params),params.ideal);
 assert(select({...params,required:[5]}).includes(5));
 assert.throws(()=>select({...params,required:[23]}),/EVENT_RANGE/);
 assert.throws(()=>select({...params,required:[1,2,3,4,5]}),/EVENT_BUDGET/);
});
test('preserve all crop extrema even off ideal',()=>{
 const coverage=frames.map(i=>i===9?8:7);
 assert(select({...params,coverage}).includes(9));
 assert.throws(()=>select({...params,coverage:frames.map(()=>7)}),/NO_PATH/);
});
test('test seam, fail closed on infeasible gait',()=>{
 assert.throws(()=>select({...params,edge:(a,b)=>b===0?Infinity:0}),/SEAM/);
 assert.throws(()=>select({...params,edge:(a,b)=>b===0?0:Infinity}),/NO_PATH/);
 const take=select({...params,edge:(a,b)=>a===0&&b===2?Infinity:0});
 assert(!take.includes(2));
});
test('skip unsafe cycles and incorrect mode',()=>{
 const p={action:'idle',job:{fps:24,mode:'loop'},plan:{mode:'loop',loop:{valid:false}}};
 assert.throws(()=>suggest(p),/LOOP_UNSAFE/);
 assert.throws(()=>suggest({...p,action:'attack'}),/MODE/);
});
const meta={cellWidth:100,cellHeight:120,anchorY:.1};
function shoes(dx=0){
 const a=Buffer.alloc(meta.cellWidth*meta.cellHeight*4);
 for(const start of [10+dx,65])for(let y=93;y<108;y++)for(let x=start;x<start+18;x++)a.fill(255,4*(y*100+x),4*(y*100+x+1));
 return a;
}
test('a planted foot is acceptable, a held pair is not',()=>{
 const a=shoes(),b=shoes(3);
 assert.equal(pair(a,b,meta,100).stall,false);
 const result=cycle([a,b,a],[1,2,3],meta,100);
 assert.equal(result.identical,1);assert.equal(result.stalls,1);
 assert(result.pairs.at(-1).seam&&result.pairs.at(-1).stall);
});
test('unresolved feet trigger review and hidden RGB does not count',()=>{
 const a=Buffer.alloc(100*120*4),b=Buffer.from(a);b[0]=255;
 const p=pair(a,b,meta,100);
 assert.equal(p.full.fraction,0);assert(p.stall&&p.failures.includes('ambiguous'));
});
test('half-open pixel span includes alpha 128 and excludes 127',()=>{
 const a=Buffer.alloc(4*5);a[3]=127;a[7]=128;a[15]=255;
 assert.deepEqual(alphaBounds(a,1,5),{first:1,last:3,h:3});
 assert.throws(()=>alphaBounds(Buffer.alloc(4),1,1),/ALPHA/);
});
test('missing or stale proof is never presented as success',()=>{
 const keys=['sha256','pixelSHA256','mapSHA256','metaSHA256','treeSHA256'];
 const reference=Object.fromEntries(keys.map(k=>[k,'h']));
 const deep={deep:true,pass:true,...reference};
 const repeat={sha256:'h',comparison:{pass:true,...Object.fromEntries(keys.map(k=>[k,true]))}};
 assert.deepEqual(matchProof(null,null,reference),{deep:null,repeat:null});
 assert.deepEqual(matchProof(deep,repeat,reference),{deep:true,repeat:true});
 assert.equal(matchProof({request:{run:'a'},result:deep},{...repeat,reference:'b'},reference).repeat,false);
 repeat.comparison.treeSHA256=false;
 assert.deepEqual(matchProof({...deep,mapSHA256:'old'},repeat,reference),{deep:false,repeat:false});
});
test('inline data cannot close a script tag, all resources stay local',async()=>{
 const payload={title:'</script><img onerror=x>&$&\u2028'};
 const value=safeData(payload);assert(!value.includes('<'));assert.deepEqual(JSON.parse(value),payload);
 for(const f of ['../a','..\\x','/x','C:/x','file:a','./a'])assert.throws(()=>within(here,f),/PATH/);
 await assert.rejects(makeWorkbench(here,'../no.html'),/OUTPUT/);
});
test('template is reusable and has a single data slot',()=>{
 const html=fs.readFileSync(path.join(here,'../assets/sprite-t0143/budget/workbench.html'),'utf8');
 assert.equal(html.split('__WORKBENCH_PAYLOAD__').length,2);
 assert(!/行尸|T-0150|Xingshi|fetch\(|<script[^>]*src=/.test(html));
});
