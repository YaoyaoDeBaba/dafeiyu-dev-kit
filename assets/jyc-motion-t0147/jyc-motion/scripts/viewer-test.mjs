// Browser-level checks for a standalone jyc/2 review desk. No web server.
import {pathToFileURL} from 'node:url';
import C from './core.cjs';
import V from './viewer.cjs';
const {assert,p,sha,write,json,verifyEntries,fresh}=C;
async function controls() {
 const M=window.motion,D=M.review,{desk}=D,n=M.model.frames;
 const $=id=>document.getElementById(id),checks=[];
 function ok(result,label){if(!result)throw Error('desk check: '+label);checks.push(label)}
 const sleep=()=>new Promise(done=>requestAnimationFrame(done));
 const after=async fn=>{
   const v=M.draws,t=performance.now();fn();
   while(M.draws===v){if(performance.now()-t>8000)throw Error('draw timeout');await sleep()}
 };
 const click=id=>after(()=>$(id).click());
 const mode=k=>after(()=>document.querySelector('[data-mode="'+k+'"]').click());
 const cue=i=>after(()=>$('cues').children[i].click());
 const key=k=>after(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true})));
 const start=+document.getElementById('mark').textContent.slice(1)-M.frame;
 ok(M.playing,'autoplay');M.play(false);await M.seek(0);
 await click('prev');ok(M.frame===n-1&&!M.playing,'step through previous wrap');
 await click('next');ok(M.frame===0,'step through next wrap');
 await after(()=>{$('seek').value=n-1;$('seek').dispatchEvent(new Event('input'))});
 ok(M.frame===n-1&&$('mark').textContent==='F'+(start+n-1),'local seek / film offset');
 for(const rate of [.25,.5,1]){document.querySelector('[data-rate="'+rate+'"]').click();ok(M.speed===rate,'speed '+rate)}
 const pose=M.model.keys[Math.floor(M.model.keys.length/2)];
 ok($('keylist').options.length===M.model.keys.length+1,'complete production key list');
 await after(()=>{$('keylist').value=pose;$('keylist').dispatchEvent(new Event('change'))});
 ok(!M.playing&&M.frame===pose,'jump production key');
 await key('[');ok(M.frame===(M.model.keys.filter(k=>k<pose).at(-1)??M.model.keys.at(-1)),'previous pose');
 await key(']');ok(M.frame===pose,'next pose');
 for(const [i,[f]]of desk.show.entries()){
   await cue(i);ok(M.frame===f&&!M.playing&&$('mark').textContent==='F'+(start+f),'highlight '+i);
 }
 await click('compare');ok(M.comparison,'reference on');
 async function matchRef(i){
   const source=await M.reference(i),[l,t,r,b]=M.model.bounds,w=r-l,h=b-t;
   const c=document.createElement('canvas');c.width=w;c.height=h;
   const g=c.getContext('2d');g.drawImage(source,l,t,w,h,0,0,w,h);
   const u=g.getImageData(0,0,w,h).data,v=$('reference').getContext('2d').getImageData(0,0,w,h).data;
   return u.every((x,j)=>x===v[j]);
 }
 ok(await matchRef(M.frame),'reference pixels match requested frame');
 await click('compare');await click('alpha');ok(!M.comparison&&M.transparent&&$('right').classList.contains('clean'),'alpha');
 const signal=()=>{const c=$('ink');return c.getContext('2d').getImageData(0,0,c.width,c.height).data};
 const before=signal();await click('bone');const bones=signal();ok(M.bones&&before.some((x,j)=>x!==bones[j]),'bones visible');
 await click('bone');ok(!M.bones&&signal().every((x,j)=>x===before[j]),'bones removed');
 await click('alpha');
 if(desk.detail.length){
   await mode('detail');ok(M.comparison&&D.mode==='detail','detail enters paired view');
   for(const [i,[f,,box]] of desk.detail.entries()){
     await cue(i);await sleep();const [x,y,w,h]=box,[l,t,r,b]=M.model.bounds;
     const visible=[['ink','right'],['reference','left']].every(([canvas,pane])=>{
       const q=$(canvas).getBoundingClientRect(),v=$(pane).getBoundingClientRect();
       const scale=Math.min(q.width/(r-l),q.height/(b-t)),X=q.left+(q.width-scale*(r-l))/2+(x-l)*scale,Y=q.top+(q.height-scale*(b-t))/2+(y-t)*scale;
       return !!$(canvas).style.transform&&X>=v.left-1&&Y>=v.top-1&&X+w*scale<=v.right+1&&Y+h*scale<=v.bottom+1;
     });
     ok(visible&&M.frame===f&&D.focus===i&&await matchRef(f),'same detail region '+i)
   }
   await click('next');ok(D.mode==='detail'&&D.focus===desk.detail.length-1,'pinned crop while stepping');
   await mode('show');ok(!M.comparison&&!$('ink').style.transform&&!$('reference').style.transform,'reset crop and auto-compare');
 }else ok(document.querySelector('[data-mode=detail]').hidden,'omit empty detail');
 await click('compare');M.rate(.5);await mode('seam');
 ok(D.mode==='seam'&&M.frame===n-1&&M.speed===.25&&!M.playing,'seam starts on last frame');
 await click('next');ok(M.frame===0&&await matchRef(0),'seam next is first');
 await click('prev');ok(M.frame===n-1,'seam previous is last');
 for(const [j,[f]]of desk.seam.entries()){
   await cue(j);ok(M.frame===f&&$('mark').textContent==='F'+(f+start),'seam marker '+j)
 }
 const observed=[],time=performance.now();
 $('play').click();
 while(performance.now()-time<Math.max(1500,desk.seam.length*8000/M.model.fps)){
   await sleep();if(observed.at(-1)!==M.frame)observed.push(M.frame);
   if(observed.length>desk.seam.length*2)break;
 }
 M.play(false);
 ok(observed.every(f=>desk.seam.some(([k])=>k===f))&&observed.some((f,i)=>i&&observed[i-1]===n-1&&f===0),'loop seam with last-to-first crossing');
 await key('Escape');ok(D.mode==='show'&&M.comparison&&M.speed===.5&&D.span===n,'restore full loop, speed and manual pair');
 await click('compare');M.rate(1);
 await after(()=>{for(let i=0;i<4;i++)$('next').click();$('seek').value=1;$('seek').dispatchEvent(new Event('input'))});
 await sleep();ok(M.frame===1&&!M.playing,'latest scrub owns paint');
 return {checks,observed,start,n};
}
async function pixels(){
 const M=window.motion,n=M.model.frames,canvas=document.getElementById('ink'),g=canvas.getContext('2d'),sums=[];
 M.play(false);await M.review.choose('show');
 for(const [id,active]of [['compare',M.comparison],['bone',M.bones],['alpha',!M.transparent]])if(active)document.getElementById(id).click();
 for(let f=0;f<=n;f++){
   await M.seek(f);
   const arr=g.getImageData(0,0,canvas.width,canvas.height).data;
   if(!arr.some((x,j)=>j%4===3&&x>0)||!arr.some((x,j)=>j%4===3&&x===0))throw Error('invalid transparent frame '+f);
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',arr));
   sums.push(Array.from(hash,x=>x.toString(16).padStart(2,'0')).join(''));
 }
 return sums;
}
export default async function({call,ev,delay,network,errors}){
 const dir=V.outputDir(process.argv[3]),plan=json(p.join(dir,'viewer.json'));
 verifyEntries(plan.files,dir);
 const proof=fresh(p.join(dir,'proof'));
 const info={id:plan.id,version:plan.desk.version,source:plan.source.sha8,checks:[],pages:[],layouts:[],network,errors,comparison:plan.expected?'previous render hashes':'cross-variant and loop only'};
 let base=plan.expected;
 const size=(width,height)=>call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});
 async function layout(name,width,height,setup){
   await size(width,height);await ev('(async()=>{'+setup+';return true})()');await delay(190);
   const data=await ev('('+function(){
     const rect=id=>{const q=document.getElementById(id).getBoundingClientRect();return [q.x,q.y,q.width,q.height].map(v=>Math.round(v*100)/100)};
     const left=rect('left'),right=rect('right');
     return {size:[innerWidth,innerHeight],document:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],stage:rect('stage'),panes:[left,right],cues:rect('cues'),mode:motion.review.mode,local:motion.frame,mark:document.getElementById('mark').textContent,paired:motion.comparison};
   }+')()');
   const file=p.join(proof,name+'.png');
   write(file,Buffer.from((await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64'));
   info.layouts.push({name,...data,sha8:sha(file).slice(0,8).toUpperCase()});
   assert(data.document[0]<=width+1&&data.panes[1][2]>0&&data.panes[1][3]>0&&(!data.paired||data.panes[0][2]>0),'layout '+name+JSON.stringify(data));
 }
 for(const [i,item] of plan.files.entries()){
   await call('Page.navigate',{url:'about:blank'});await delay(90);await size(390,844);
   await call('Page.navigate',{url:pathToFileURL(p.join(dir,item.path)).href});
   let ready=false;
   for(let step=0;step<350;step++){if(await ev('!!window.motion?.ready')){ready=true;break}await delay(60)}
   assert(ready,'load '+item.path+' '+await ev('document.body.innerText.slice(0,160)'));
   const res=await ev('('+controls+')()');
   assert.equal(res.start,plan.start);assert.equal(res.n,plan.frames);
   info.checks.push(...res.checks.map(k=>item.mode+': '+k));
   if(!i){
     await layout('portrait',390,844,'await motion.review.jump(0)');
     await layout('paired',390,844,'document.getElementById("compare").click();await motion.review.jump(Math.min(1,motion.review.desk.show.length-1))');
     if(plan.desk.detail.length){
       await layout('detail',390,844,'await motion.review.choose("detail");await motion.review.jump(Math.min(2,motion.review.desk.detail.length-1))');
       await layout('wide',1366,860,'await motion.review.jump(0)');
     }
     await layout('seam',390,844,'await motion.review.choose("seam")');
     await layout('landscape',844,390,'document.getElementById("alpha").click();document.getElementById("bone").click();await motion.seek(0)');
     await layout('small-wide',568,320,'await motion.seek(0)');
     await layout('tablet',768,1024,'await motion.review.choose("show");await motion.seek(0)');
     await layout('compact',320,568,'await motion.review.choose("show");document.getElementById("compare").click();document.getElementById("alpha").click();document.getElementById("bone").click();await motion.seek(0)');
   }
   const hashes=await ev('('+pixels+')()');base??=hashes;
   const differences=hashes.flatMap((hash,j)=>base[j]===hash?[]:[j]);
   assert.equal(hashes.length,plan.frames+1);assert.equal(hashes[0],hashes.at(-1));assert.deepEqual(differences,[],item.path);
   info.pages.push({name:item.path,sha8:item.sha8,count:hashes.length,loop:hashes[0]===hashes.at(-1),seamObserved:res.observed,differences,hashes});
   console.log(item.path,res.checks.length,'checks',hashes.length,'frames incl. loop');
 }
 info.ok=!network.length&&!errors.length&&info.pages.length>0;
 write(p.join(proof,'interaction.json'),info);assert(info.ok);
}
