// Compare playback pressure separately from lossless, frame-by-frame inspection.
import {pathToFileURL} from 'node:url';
import C from './core.cjs';
const [a,b,variant='post']=process.argv.slice(3),dir=C.actionDir(a,b),out=C.product(a,b);
const {p,sha,json,assert,write}=C;
export default async function({ev,call,delay,network,errors}){
 const report=json(p.join(out,'report.json')),dur=report.frames/report.fps;
 C.id(variant);
 const list=[['png',p.join(out,'index.html')],['plain',p.join(dir,variant,'plain.html')],['shared',p.join(dir,variant,'shared.html')]];
 const result={conditions:'Edge offline, 390x844 CSS pixels, DPR1. RequestAnimationFrame sampled on this machine, no device claim.',variants:{}};
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 for(const [mode,file] of list){
   await call('Page.navigate',{url:'about:blank'});await delay(150);
   const start=Date.now();await call('Page.navigate',{url:pathToFileURL(file).href});
   let ok=false;
   for(let i=0;i<400;i++){if(await ev('!!window.motion?.ready')){ok=true;break}await delay(60)}
   assert(ok,'no '+mode+' viewer');const startup=Date.now()-start;
   const info=await ev('('+async function(samples){
     const M=motion;await M.seek(0);M.rate(1);const seen=new Set(),start=performance.now(),initial=M.draws;
     let changes=0,peakMs=0,at=start,old=0;
     M.play(true);
     await new Promise(done=>{
        const next=now=>{
           seen.add(M.frame);
           if(M.frame!==old){changes++;old=M.frame;peakMs=Math.max(peakMs,now-at);at=now}
           if(now-start>=samples)done();else requestAnimationFrame(next)
        };
        requestAnimationFrame(next)
     });
     M.play(false);const ms=performance.now()-start;
     return {cache:typeof donorSessions==='undefined'?null:donorSessions.get(M.model)?.stats(),ms,draws:M.draws-initial,presentedChanges:changes,unique:seen.size,peakGapMs:Math.max(peakMs,performance.now()-at),hz:1000*changes/ms};
   }+')('+Math.ceil(Math.max(2300,dur*2000))+')');
   result.variants[mode]={sha8:sha(file).slice(0,8).toUpperCase(),startup,...info};
   console.log(mode,JSON.stringify(result.variants[mode]))
 }
 write(p.join(dir,variant==='post'?'bench.json':variant+'-bench.json'),{...result,network,errors});
}
