import {open,shot} from './film-screen.mjs';
import C from './core.cjs';
const {guard,full,root,p,fresh,id,write,assert}=C;
// Desktop Edge with HTTP blocked. Viewport tests are not device captures.
async function performanceRun(name,compare,swap=false){
 const m=window.motion,a=m.engine.armory;
 const delay=n=>new Promise(ok=>setTimeout(ok,n));
 if(m.comparison!==compare)document.querySelector('#compare').click();
 await m.seek(0);await m.equip(name);m.rate(1);await delay(220);
 const stamp=[],swaps=[];
 const clock=performance.now.bind(performance);
 const observer=new MutationObserver(()=>{
   const f=m.frame,t=clock()-start;
   if(stamp.at(-1).f!==f)stamp.push({f,t:+t.toFixed(2)});
 });
 observer.observe(document.getElementById('count'),{childList:true,subtree:true});
 const start=clock();stamp.push({f:0,t:0});m.play(true);
 if(swap){
   for(const w of ['sword','bare','halberd','sword','halberd','bare']){
     await delay(560);const before=m.frame;
     document.querySelector('[data-item="'+w+'"]').click();await delay(8);
     swaps.push({before,after:m.frame,weapon:a.weapon,expected:w,play:m.playing});
   }
 }
 await delay(Math.max(0,4250-(clock()-start)));m.play(false);observer.disconnect();
 let lost=0,total=0,end=-1;
 const gaps=[];
 for(let i=1;i<stamp.length;i++){
   const f0=stamp[i-1],f1=stamp[i],step=(f1.f-f0.f+96)%96;
   total+=step;lost+=Math.max(0,step-1);
   gaps.push(f1.t-f0.t);if(end<0&&f1.f<f0.f)end=f1.t;
 }
 const pct=gaps.slice().sort((a,b)=>a-b);
 const seen=new Set(stamp.map(q=>q.f)).size;
 return {name,compare,swap,cycleMs:end,unique:seen,total,lost,gap95:+pct[Math.floor(.95*pct.length)].toFixed(2),gapMax:+Math.max(...gaps).toFixed(2),swaps,stamp}
}
async function controls(){
 const m=window.motion,a=m.engine.armory,press=k=>document.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true})),click=id=>document.getElementById(id).click();
 const sleep=()=>new Promise(ok=>setTimeout(ok,72));
 let passed=[];const must=(ok,s)=>{if(!ok)throw Error('Viewer failed: '+s);passed.push(s)};
 if(m.comparison)click('compare');
 await m.seek(24);await m.equip('halberd');const handle=document.getElementById('trails');
 const bytes=()=>document.querySelector('#ink').toDataURL();
 const start=bytes();
 for(const [k,v]of [['2','sword'],['3','bare'],['1','halberd']]){
   press(k);await sleep();
   must(m.frame===24&&a.weapon===v&&handle.disabled===(v==='bare')&&!m.playing&&document.querySelector('[data-item="'+v+'"]').getAttribute('aria-pressed')==='true','hotkey '+k);
   must((bytes()===start)===(v==='halberd'),'render '+v)
 }
 press('l');await sleep();must(!a.light&&bytes()!==start,'disable trail');click('trails');await sleep();must(a.light&&bytes()===start,'restore trail');
 press('b');await sleep();must(m.bones&&bytes()!==start,'bones');
 const rest=bytes();
 // The bone overlay includes antialiased vector lines. Retain exact comparison
 // for the real unmarked art and log overlay-only one-level RGB rounding.
 const canvas=document.getElementById('ink');
 const rgba=()=>canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
 const bonePixels=rgba();
 const slider=document.getElementById('angle');slider.value='12';slider.dispatchEvent(new Event('input'));await sleep();
 must(!m.playing&&m.gripAngle===12&&bytes()!==rest&&m.frame===24,'wrist control');
 click('resetAngle');await sleep();
 const restored=rgba();let changed=0,largest=0,alpha=0;
 for(let i=0;i<restored.length;i++){
   const d=Math.abs(restored[i]-bonePixels[i]);
   if(d){changed++;if(i%4===3)alpha++;if(d>largest)largest=d}
 }
 must(m.gripAngle===0&&m.frame===24&&changed<=32&&largest<=1&&!alpha,'reset wrist overlay (different channels '+changed+', peak '+largest+', alpha changes '+alpha+')');
 await m.testGrip(-15);await m.equip('bare');
 must(!m.gripAngle&&document.getElementById('adjust').hidden,'disable wrist when empty');await m.equip('halberd');
 press('b');
 press('t');await sleep();must(m.transparent&&bytes()!==start,'alpha');press('t');await sleep();
 press('c');await sleep();must(m.comparison&&m.frame===24,'compare');press('c');
 press('ArrowRight');await sleep();must(m.frame===25,'step');
 press('ArrowLeft');await sleep();must(m.frame===24,'back');
 await m.seek(95);click('next');await sleep();must(m.frame===0,'wrap');
 document.querySelector('[data-rate="0.5"],[data-rate=".5"]').click();must(m.speed===.5,'half');
 await m.review.choose('seam');must(m.speed===.25&&m.frame===95&&m.review.span===4,'seam start');
 click('next');await sleep();must(m.frame===0&&m.review.mode==='seam','seam wrap');
 await m.review.choose('show');must(m.speed===.5,'restore speed');m.rate(1);
 const seek=document.querySelector('#seek');seek.value='69';seek.dispatchEvent(new Event('input'));await sleep();must(m.frame===69&&!m.playing,'scrub');
 const all=document.querySelector('#keylist');all.value='58';all.dispatchEvent(new Event('change'));await sleep();must(m.frame===58&&all.options.length===97,'select');
 await m.review.choose('detail');
 for(let i=0;i<m.review.desk.detail.length;i++){await m.review.jump(i);must(m.comparison&&m.frame===m.review.desk.detail[i][0]&&m.review.focus===i,'detail '+i)}
 await m.review.choose('show');must(!m.comparison,'exit detail');
 for(const [i,[f]] of m.review.desk.show.entries()){await m.review.jump(i);must(m.frame===f,'cue '+i)}
 const previous=m.frame;
 let bad=false;try{await m.equip('spear')}catch{bad=true}
 must(bad&&m.frame===previous&&a.weapon==='halberd','reject unsupported');
 await m.seek(24);must(bytes()===start,'identical reset');
 return passed
}
export default async function(ctx){
 const {call,ev,network,errors,delay}=ctx,src=guard(root,full(process.argv[3])),dest=fresh(p.join(src,id(process.argv[4])));
 await call('Emulation.setDeviceMetricsOverride',{width:1280,height:920,deviceScaleFactor:1,mobile:false});
 const start=Date.now();await open(ctx,src);const readyMs=Date.now()-start;
 const metrics=[];
 for(const args of [['halberd',false],['sword',false],['bare',false],['halberd',true,true]]){
  const q=await ev('('+performanceRun.toString()+')(...'+JSON.stringify(args)+')');
  console.log('offline',q.name,q.compare,q.cycleMs,q.unique,q.lost,q.gap95,q.gapMax);
  metrics.push(q);assert(q.cycleMs>0&&q.swaps.every(x=>x.weapon===x.expected&&x.play&&((x.after-x.before+96)%96)<4));
 }
 write(p.join(dest,'playback.json'),metrics);
 const passed=await ev('('+controls.toString()+')()');
 const list=[];
 async function screen(w,h,name,task){
   if(task)await ev('(async()=>{'+task+'})()');
   const dim=await shot(ctx,dest,w,h,name);
   const boxes=await ev(`[...document.querySelectorAll('[data-item],#play,#trails,#next,#prev,#alpha,#bone,#compare,#keylist')].map(b=>{let {left,top,width,height}=b.getBoundingClientRect();return [b.dataset.item||b.id,...[left,top,width,height].map(x=>+x.toFixed(1))]})`);
   const outside=boxes.filter(([_,x,y,a,b])=>x<-.5||y<-.5||x+a>w+1||a<10||b<10);
   const bottom=Math.max(...boxes.map(([_,x,y,a,b])=>b+y));
   list.push({name,w,h,dim,bottom,boxes,outside});console.log(name,dim,bottom,JSON.stringify(outside));
 }
 await screen(1280,920,'desktop');
 await screen(390,844,'mobile');
 await screen(360,740,'phone-sword',"await motion.seek(46);await motion.equip('sword')");
 await screen(320,568,'compact',"await motion.seek(70);await motion.equip('bare')");
 await screen(844,390,'landscape',"await motion.seek(19);await motion.equip('halberd')");
 await screen(1366,768,'pair',"document.querySelector('#compare').click();await motion.seek(70)");
 await screen(390,844,'pair-mobile',"await motion.seek(13);await motion.equip('bare')");
 await screen(1260,940,'detail',"await motion.review.choose('detail');await motion.review.jump(4);await motion.equip('sword')");
 for(const [f,item] of [[65,'halberd'],[64,'sword'],[68,'halberd'],[69,'halberd'],[81,'bare'],[0,'bare'],[24,'bare']]){
   await screen(430,932,'F'+f+'-'+item,"await motion.review.choose('detail');await motion.review.jump(motion.review.desk.detail.findIndex(t=>t[0]==="+f+"));await motion.equip('"+item+"');if(motion.frame!=="+f+")throw Error('detail cue')");
 }
 await screen(390,844,'rig-mobile',"await motion.review.choose('show');document.querySelector('#compare').click();document.querySelector('#bone').click();await motion.seek(58);await motion.equip('halberd')");
 await screen(390,844,'rotate-mobile',"await motion.seek(24);await motion.testGrip(-12)");
 await screen(1140,865,'seam',"document.querySelector('#bone').click();await motion.review.choose('seam')");
 write(p.join(dest,'controls.json'),{environment:'offline desktop Edge / emulated viewports only',readyMs,passed,network,errors,list});
 console.log('control cases',passed.length,'device profiles',list.length);
 assert(list.every(q=>!q.outside.length&&q.dim.w===q.w),'horizontal overflow or missing controls');
}
