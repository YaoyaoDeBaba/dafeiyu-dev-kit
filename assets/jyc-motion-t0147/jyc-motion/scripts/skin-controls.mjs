// Keep the A3 functional checks in sync. Adapt the reference drawing hook from
// source frames to a second draw of the original skeletal model.
import C from './core.cjs';
const {p,assert,write,read,sha}=C;
const template=read(p.join(import.meta.dirname,'viewer-test.mjs'));
const checks=template.slice(template.indexOf('async function controls()'),template.indexOf('async function pixels()'));
const bind="const g=c.getContext('2d');g.drawImage(source,l,t,w,h,0,0,w,h);";
assert(checks.includes(bind),'A3 viewer-test changed');
const tests=checks.replace(bind,"const g=c.getContext('2d',{willReadFrequently:true}),z=M.engine.pose(i);if(!M.transparent)M.shadow(g,z,false);M.engine.draw(g,source,z,{skin:false,bones:M.bones});")
 .replace('return {checks,observed,start,n};',String.raw`
   await M.seek(n===13?10:70);
   const ink=signal();await key('g');ok(!M.engine.state.fx&&signal().some((x,i)=>x!==ink[i]),'animated light off');
   await click('fx');ok(M.engine.state.fx&&signal().every((x,i)=>x===ink[i]),'animated light on');
   await key('l');ok(M.engine.state.originalArc&&signal().some((x,i)=>x!==ink[i]),'raw flame');
   await click('arc');ok(!M.engine.state.originalArc&&signal().every((x,i)=>x===ink[i]),'R6 light');
   await click('compare');await key('v');
   const pair=$('reference').getContext('2d').getImageData(0,0,M.model.width,M.model.height).data;
   ok(!M.engine.state.use&&signal().every((x,i)=>x===pair[i]),'default identical panes');
   await click('switch');ok(M.engine.state.use&&signal().every((x,i)=>x===ink[i]),'skin restored');
   await click('compare');
   await M.seek(0);const from=performance.now(),initial=M.draws;
   M.play(true);const seq=[];
   while(performance.now()-from<4400){
    await sleep();if(seq.at(-1)?.frame!==M.frame)seq.push({frame:M.frame,at:+(performance.now()-from).toFixed(1)});
   }
   M.play(false);
   const timing={ms:performance.now()-from,draws:M.draws-initial,distinct:new Set(seq.map(q=>q.frame)).size,seq};
   timing.rate=+(timing.draws*1000/timing.ms).toFixed(2);
   return {checks,observed,start,n,timing};
`);
export default async function({call,ev,delay,network,errors},dir,out,page){
 const info={page:C.record(page,dir),checks:[],layouts:[],network,errors};
 const size=(width,height)=>call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});
 async function layout(name,width,height,setup){
   await size(width,height);await ev('(async()=>{'+setup+';return true})()');await delay(245);
   const data=await ev('('+function(){
     const rect=id=>{const q=document.getElementById(id).getBoundingClientRect();return [q.x,q.y,q.width,q.height].map(v=>Math.round(v*100)/100)};
     const left=rect('left'),right=rect('right');
     const ids=['switch','arc','alpha','fx','compare','bone','prev','next','play','keylist'];
     const controls=ids.map(rect),clipped=ids.filter((id,i)=>{const [x,y,w,h]=controls[i];return x<-.5||x+w>innerWidth+.5||w<4||h<4||y<-.5||y+h>innerHeight+.5});
     return {size:[innerWidth,innerHeight],document:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],stage:rect('stage'),panes:[left,right],cues:rect('cues'),mode:motion.review.mode,local:motion.frame,mark:document.getElementById('mark').textContent,paired:motion.comparison,clipped,controls};
   }+')()');
   const file=p.join(out,name+'.png');
   write(file,Buffer.from((await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64'));
   info.layouts.push({name,...data,sha8:sha(file).slice(0,8).toUpperCase()});
   assert(data.document[0]<=width+1&&data.panes[1][2]>0&&data.panes[1][3]>0&&(!data.paired||data.panes[0][2]>0),'layout '+name+JSON.stringify(data));
 }
 await size(390,844);await delay(210);
 const res=await ev('('+tests+')()');
 assert([13,96].includes(res.n));assert.equal(res.start,res.n===13?14:0);
 info.checks=res.checks;info.seam=res.observed;info.timing=res.timing;
 await layout('portrait',390,844,'await motion.review.jump(0)');
 await layout('paired',390,844,'document.getElementById("compare").click();await motion.review.jump(4)');
 await layout('detail',390,844,'await motion.review.choose("detail");await motion.review.jump(2)');
 await layout('wide',1366,860,'await motion.review.jump(0)');
 await layout('seam',390,844,'await motion.review.choose("seam")');
 await layout('landscape',844,390,'document.getElementById("alpha").click();document.getElementById("bone").click();await motion.seek(0)');
 await layout('small-wide',568,320,'await motion.seek(0)');
 await layout('tablet',768,1024,'await motion.review.choose("show");await motion.seek(0)');
 await layout('compact',320,568,'await motion.review.choose("show");document.getElementById("compare").click();document.getElementById("alpha").click();document.getElementById("bone").click();await motion.seek(0)');
 info.ok=!network.length&&!errors.length&&!info.layouts.some(r=>r.clipped.length);
 write(p.join(out,'interaction.json'),info);
 console.log('desk',info.checks.length,'checks,',info.layouts.length,'layouts,',info.timing.rate,'draws/s, clipped:',info.layouts.filter(r=>r.clipped.length).map(r=>[r.name,r.clipped]));
 assert(info.ok,'desk layout regression');
}