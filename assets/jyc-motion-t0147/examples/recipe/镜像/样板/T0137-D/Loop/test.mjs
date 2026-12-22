import I from '../../tools/io.cjs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {uri} from '../../tools/board.mjs';
const D='T0137-D/Loop/';
export default async function({ev,call,delay,network,errors}){
 const size=async(width,height,mobile=true)=>call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
 const out=async name=>{
   await delay(110);
   const img=await call('Page.captureScreenshot',{format:'png',fromSurface:true});
   I.fs.writeFileSync(D+'inspect/'+name+'.png',Buffer.from(img.data,'base64'));
   return ev('({page:[innerWidth,innerHeight],size:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],area:[...document.querySelectorAll(".pane")].map(n=>[n.clientWidth,n.clientHeight])})')
 };
 await size(390,844);
 await call('Page.navigate',{url:pathToFileURL(path.resolve(D+'index.html')).href});
 for(let i=0;i<150;i++){
    if(await ev('!!window.motion?.paired'))break;
    if(errors.length)throw Error('load failed');
    await delay(100)
 }
 if(!await ev('!!window.motion?.paired'))throw Error(await ev('document.body.innerText.slice(0,450)'));
 const views={};
 await ev('motion.seek(0);true');views.mobile=await out('portrait');
 const ids=[];
 for(let f=57;f<=75;f++){
   const url=uri(D+'render/'+I.file(f));
   const score=await ev('('+async function(f,url){
     const {R,clip}=motion.pack;
     motion.seek(f-57);
     if(f===75)clip.frame(f);
     const orig=new Image();orig.src=url;await orig.decode();
     const c=R.make(800,692),g=R.ctx(c);g.drawImage(orig,0,0);
     const a=g.getImageData(0,0,800,692).data,b=R.ctx(R.surface).getImageData(190,72,800,692).data;
     let different=0,alphaDiff=0,visible=0,err=0,major=0;
     for(let i=0;i<a.length;i+=4){
        const k=Math.abs(a[i+3]-b[i+3]);
        if(k>0)alphaDiff++;if(a[i+3]||b[i+3])visible++;
        const e=Math.max(k,...[0,1,2].map(j=>Math.abs(a[i+j]*a[i+3]-b[i+j]*b[i+3])/255));
        if(e>0)different++;if(e>2)major++;err=Math.max(err,e)
     }
     return {f,different,alphaDiff,visible,major,err}
   }+')('+f+','+JSON.stringify(url)+')');ids.push(score)
 }
 await ev('motion.seek(8);document.getElementById("compare").click();true');views.paired=await out('paired');
 await ev('document.getElementById("bone").click();document.getElementById("alpha").click();true');views.bones=await out('bones');
 await size(844,390);views.landscape=await out('landscape');
 await size(1366,823,false);await ev('document.getElementById("compare").click();document.getElementById("bone").click();document.getElementById("alpha").click();motion.seek(17);true');views.desktop=await out('desktop');
 const control=await ev('('+async function(){
    const btn=id=>document.getElementById(id);
    const values=[];btn('next').click();values.push(motion.frame);
    btn('prev').click();values.push(motion.frame);const seek=btn('seek');seek.value=6;seek.dispatchEvent(new Event('input'));values.push(motion.frame);
    document.querySelector('[data-rate="0.25"]').click();btn('play').click();
    let start=performance.now();await new Promise(resolve=>setTimeout(resolve,670));let elapsed=performance.now()-start;
    values.push(motion.frame);btn('play').click();const paused=motion.frame;
    await new Promise(resolve=>setTimeout(resolve,145));values.push(motion.frame);
    motion.rate(1);motion.seek(0);let visits=[];start=performance.now();motion.play(true);
    await new Promise(resolve=>{function check(now){if(visits.at(-1)!==motion.frame)visits.push(motion.frame);if(now-start>2250)return resolve();requestAnimationFrame(check)}requestAnimationFrame(check)});
    motion.play(false);const hz=1000*(visits.length-1)/(performance.now()-start);
    return {values,elapsed,hz,visits,pass:values[0]===0&&values[1]===17&&values[2]===6&&Math.abs((paused-6)-elapsed*.006)<1.2&&values[4]===paused&&new Set(visits).size===18}
 }+')()');
 // Verify half-time geometry from the packed editor rig separately. The visible timeline is at film rate.
 const halves=[];
 for(let f=57;f<75;f++){
   const url=uri(D+'half/'+I.file(f));
   halves.push(await ev('('+async function(f,url){
      const {R,clip}=motion.pack;const {test}=clip.frame(f+.5);
      const q=R.make(800,692),g=R.ctx(q),img=new Image();img.src=url;await img.decode();g.drawImage(img,0,0);
      const a=g.getImageData(0,0,800,692).data,b=R.ctx(R.surface).getImageData(190,72,800,692).data;
      let diff=0;for(let i=0;i<a.length;i+=4)if(a[i+3]!==b[i+3])diff++;
      return {f:f+.5,diff,seam:test.boundary,math:test.math,det:test.det};
   }+')('+f+','+JSON.stringify(url)+')'))
 }
 const status={halves,hash:I.sha(D+'index.html'),ids,views,control,network,errors,pass:halves.every(t=>t.math<=.1&&t.seam<=1&&!t.diff&&t.det>0)&&ids.every(t=>!t.major)&&control.pass&&!network.length&&!errors.length&&Object.values(views).every(v=>v.size[0]===v.page[0])};
 I.write(D+'offline.json',status);console.log('pass',status.pass,'changed',ids.filter(t=>t.major).slice(0,2),'views',views,'player',control.values,control.hz);
 if(!status.pass)throw Error('inspect offline.json');
}
