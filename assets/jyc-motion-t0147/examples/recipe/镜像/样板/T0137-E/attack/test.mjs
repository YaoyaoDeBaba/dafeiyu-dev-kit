// Run in a clean, network-disabled Edge profile. Exercise actual UI events.
import I from '../../tools/io.cjs';
import {D,open,shot} from './open.mjs';
export default async function(api){
 const {ev,errors,network,delay}=api,resize=await open(api,390,844);
 const data={sha256:I.sha(D+'index.html'),layouts:{},controls:[],errors,network};
 const wait=async()=>{for(let i=0;i<300;i++){if(await ev('motion.ready'))return;await delay(10)}throw Error('readiness')};
 const check=async(cmd,test)=>{await ev(cmd);await wait();if(!await ev(test))throw Error('Control: '+cmd+' did not satisfy '+test);data.controls.push(cmd)};
 const click=(id,probe)=>check('document.getElementById("'+id+'").click()',probe);
 await click('prev','motion.frame===95');await click('next','motion.frame===0');
 for(let f of [10,24,46,58,70,82,24]){
   await check('document.querySelector("[data-beat=\\\"'+f+'\\\"]").click()','motion.frame==='+f);
 }
 data.layouts.portrait=await shot(api,'phone');
 await click('compare','document.getElementById("stage").classList.contains("compare")&&motion.refs.items.size>0');
 await click('bone','document.getElementById("bone").getAttribute("aria-pressed")==="true"');
 await click('alpha','document.getElementById("right").classList.contains("clean")');
 await click('lights','document.getElementById("lights").textContent==="原片刀光"');
 await check('(()=>{const s=document.getElementById("seek");s.value=70;s.dispatchEvent(new Event("input"))})()','motion.frame===70');
 data.layouts.portraitDual=await shot(api,'phone2');
 await resize(844,390,true);data.layouts.landscape=await shot(api,'landscape');
 await resize(1366,860,false);data.layouts.desktop=await shot(api,'pc');
 for(const k of ['alpha','bone','lights'])await click(k,'document.getElementById("'+k+'").getAttribute("aria-pressed")==="false"');
 await check('Promise.all([12,51,45,0,92,66,22,50,91,20].map(k=>motion.seek(k)))','motion.frame===20');
 for(let speed of [0.25,0.5,1])await check('document.querySelector("[data-rate=\\\"'+speed+'\\\"]").click()','motion.speed==='+speed);
 await check('document.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight"}))','motion.frame===21');
 await check('document.dispatchEvent(new KeyboardEvent("keydown",{key:"3"}))','motion.frame===58');
 await click('compare','!document.getElementById("stage").classList.contains("compare")');
 await resize(390,844,true);await delay(330);
 data.playback=await ev(`(async()=>{
    const m=motion;await m.seek(0);let t=performance.now(),d=m.draws,shown=[],last=-1,intervals=[],now=t;
    document.getElementById('play').click();
    while(performance.now()-t<4550){
       await new Promise(resolve=>requestAnimationFrame(resolve));
       if(m.frame!==last){let x=performance.now();if(last!==-1)intervals.push(x-now);now=x;last=m.frame;shown.push(last)}
    }
    document.getElementById('play').click();
    const ms=performance.now()-t;
    return {ms,draws:m.draws-d,hz:1000*(m.draws-d)/ms,uniqueFrames:new Set(shown).size,maxFrameMs:Math.max(...intervals),loaded:m.atlas.items.size,paused:document.getElementById("play").dataset.paused==='true',last,notice:document.getElementById('loadnote').hidden?null:document.getElementById('loadnote').textContent}
 })()`);
 data.ok=!errors.length&&!network.length&&data.playback.paused&&!data.playback.notice&&Object.values(data.layouts).every(({page,size})=>page[0]===size[0]&&page[1]===size[1]);
 I.write(D+'proof/controls.json',data);console.log(JSON.stringify({...data,controls:data.controls.length}));
 if(!data.ok)throw Error('control audit')
}
