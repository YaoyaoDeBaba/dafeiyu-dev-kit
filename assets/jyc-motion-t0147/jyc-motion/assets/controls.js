(async function(){
 'use strict';
 const $=id=>document.getElementById(id);
 try {
   const {model,originals,images,start,desk}=JSON.parse($('bundle').textContent);$('bundle').remove();
   const {frames:n,fps,bounds:[l,t,r,b]}=model,engine=actorEngine(model,images);
   const surface=$('ink'),g=surface.getContext('2d',{willReadFrequently:true}),ref=$('reference').getContext('2d',{willReadFrequently:true});
   const w=r-l,h=b-t,rates=[...document.querySelectorAll('[data-rate]')],meter=$('ticks');
   const views=[['left','reference'],['right','ink']],seamFrames=desk.seam.map(v=>v[0]);
   let mode='show',detailIndex=-1,oldSpeed=1,restorePair=false;
   const meta=$('modeNote'),subtitle=meta.textContent,options=[...document.querySelectorAll('[data-mode]')];
   // Scale the exact same source rectangle in both panes. The backing
   // canvas and the exported film coordinates remain unchanged.
   function crop(){
     for(const [pane,canvas] of views){
       const target=$(canvas);
       if(mode!=='detail'||detailIndex<0){target.style.transform='';continue}
       const [x,y,c,d]=desk.detail[detailIndex][2],box=$(pane).getBoundingClientRect();
       const pw=box.width,ph=box.height;if(!pw||!ph)continue;
       const fit=Math.min(pw/w,ph/h),actual=Math.max(fit,.9*Math.min(pw/c,ph/d)),scale=actual/fit;
       function shift(offset,span,dimension,extent){
         const limit=Math.max(0,(dimension*actual-extent)*.5);
         return Math.min(limit,Math.max(-limit,(dimension*.5-offset-span*.5)*actual));
       }
       target.style.transform='translate('+shift(x-l,c,w,pw)+'px,'+shift(y-t,d,h,ph)+'px) scale('+scale+')';
     }
   }
   let ratio=0;function resize(){
     crop();const box=$('right').getBoundingClientRect(),value=box.width/box.height;
     if(!Number.isFinite(value)||!value||Math.abs(ratio-value)<.01)return;
     const paper=paperStage(value);paper.id='back';$('back').replaceWith(paper);ratio=value
   }
   resize();const observer=new ResizeObserver(resize);for(const [pane] of views)observer.observe($(pane));
   let frame=-1,clock=0,last=performance.now(),speed=1,playing=false,comparison=false,bones=false,clear=false,serial=0,draws=0;
   let ready=false;
   const refs=new Map();
   async function reference(i){
     if(refs.has(i))return refs.get(i);
     const promise=(async()=>{const im=new Image();im.src=originals[i];await im.decode();return im})();
     refs.set(i,promise);if(refs.size>6)refs.delete(refs.keys().next().value);return promise
   }
   meter.innerHTML='<b></b>'.repeat(Math.min(48,n));
   let dots=[];
   const keylist=$('keylist'),cues=$('cues');
   const title=f=>'F'+(start+f);
   $('keyCount').textContent='制作帧 '+model.keys.length;
   keylist.add(new Option('选择制作帧','',true,true));keylist.options[0].disabled=true;
   for(const k of model.keys)keylist.add(new Option(title(k)+'　'+(desk.show.find(q=>q[0]===k)?.[1]||(model.events?.includes(k)?'动作事件':'制作姿势')),String(k)));
   const keyIndex=new Map(model.keys.map((k,i)=>[k,i+1]));
   const note=(s)=>{meta.textContent=s;meta.title=s};
   const active=()=>desk[mode];
   function paintCues(f){
     for(const [at,node] of dots)node.classList.toggle('reached',at<=f);
     for(const [i,btn]of [...cues.children].entries()){
       const current=mode==='detail'?i===detailIndex:active()[i][0]===f;
       btn.setAttribute('aria-pressed',String(current));
     }
     const row=active().find(q=>q[0]===f);
     if(mode==='show')note(!playing&&row?row[1]:subtitle);
     else if(mode==='detail')note(desk.detail[detailIndex][1]+' · 局部');
     else note('末帧 '+title(n-1)+' → 首帧 '+title(0)+' · '+seamFrames.length+' 帧循环');
   }
   function markers(){
     for(const btn of options){
       btn.hidden=!desk[btn.dataset.mode]?.length;btn.setAttribute('aria-pressed',String(mode===btn.dataset.mode));
     }
     for(const [,node]of dots)node.remove();
     dots=active().map(([f])=>{
       const node=document.createElement('i');node.style.setProperty('--x',100*f/(n-1)+'%');meter.append(node);return [f,node];
     });
     cues.replaceChildren();
     for(const [i,[f,label]] of active().entries()){
       const btn=document.createElement('button'),tag=document.createElement('b'),word=document.createElement('span');
       tag.textContent=title(f);word.textContent=label;word.className='long';
       const brief=document.createElement('span'),parts=label.split(' · ')[0].split(/[、和与]/);
       brief.className='short';brief.textContent=label==='倒数第二帧'?'末帧前':parts.length>2?parts.slice(0,2).join('、'):label.split(' · ')[0];
       btn.className='cue';btn.title=title(f)+'　'+label;btn.setAttribute('aria-label',btn.title);
       btn.append(tag,word,brief);btn.onclick=()=>jump(i);cues.append(btn);
     }
     cues.scrollLeft=0;
   }
   function pair(enable){
     comparison=enable;$('compare').setAttribute('aria-pressed',String(enable));$('stage').classList.toggle('compare',enable);resize();
   }
   function exitSpecial(){
     if(mode==='seam')rate(oldSpeed);
     if(mode==='detail'&&restorePair)pair(false);
     mode='show';restorePair=false;detailIndex=-1;crop();
   }
   async function jump(i){
     const item=active()[i];if(!item)return;
     if(mode==='detail'){detailIndex=i;crop()}
     await seek(item[0]);
   }
   async function choose(next){
     if(!desk[next]?.length||!['show','detail','seam'].includes(next))return;
     const current=Math.max(0,frame);play(false);exitSpecial();mode=next;markers();
     if(mode==='detail'){
       restorePair=!comparison;pair(true);
       const nearest=active().reduce((best,row,i)=>Math.abs(row[0]-current)<Math.abs(active()[best][0]-current)?i:best,0);
       await jump(nearest);
     }else if(mode==='seam'){
       oldSpeed=speed;rate(.25);await seek(n-1);
     }else await seek(current);
   }
   for(const btn of options)btn.onclick=()=>choose(btn.dataset.mode);
   keylist.onchange=()=>{const k=+keylist.value;keylist.selectedIndex=0;if(!keyIndex.has(k))return;exitSpecial();markers();seek(k)};
   markers();
   function shadow(ctx,z){
     const feet=model.ground||[];
     if(!feet.length)return;
     ctx.save();ctx.translate(-l,-t);
     function wash(x,y,a,d,opacity){
       ctx.save();ctx.translate(x,y);ctx.scale(a,d);
       const grad=ctx.createRadialGradient(0,0,0,0,0,1);
       grad.addColorStop(0,'rgba(42,41,36,'+opacity+')');grad.addColorStop(.58,'rgba(42,41,36,'+(opacity*.40)+')');grad.addColorStop(1,'rgba(42,41,36,0)');
       ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore();
     }
     const p=feet.map(([u,v])=>[(z.b[u][0]+z.b[v][0])/2,Math.max(z.b[u][1],z.b[v][1]),Math.abs(z.b[v][0]-z.b[u][0])/2]);
     wash(p.reduce((s,v)=>s+v[0],0)/p.length,p.reduce((s,v)=>s+v[1],0)/p.length,w*.26,h*.023,.20);
     for(let [x,y,r] of p)wash(x,y,Math.max(r*1.68,18),h*.011,.52);
     ctx.restore()
   }
   const wrap=(v,count)=>((v%count)+count)%count;
   const toFrame=pos=>mode==='seam'?seamFrames[wrap(Math.floor(pos),seamFrames.length)]:wrap(Math.floor(pos),n);
   const span=()=>mode==='seam'?seamFrames.length:n;
   let desired=0;
   async function show(i){
     const ticket=++serial,f=desired=wrap(Math.floor(i),n),z=engine.pose(f);
     const [img,orig]=await Promise.all([engine.page(z.key),comparison?reference(f):null]);
     if(ticket!==serial)return;
     frame=f;draws++;g.clearRect(0,0,w,h);
     if(!clear)shadow(g,z);
     engine.draw(g,img,z,{bones});
     if(orig)ref.drawImage(orig,l,t,w,h,0,0,w,h);
     $('count').textContent='第 '+String(f+1).padStart(2,'0')+' / '+n+' 帧';
     $('mark').textContent='F'+(f+start);$('seek').value=f;$('seek').setAttribute('aria-valuetext','原片 F'+(f+start));
     meter.style.setProperty('--progress',100*f/(n-1)+'%');
     paintCues(f);
     for(let j=1;j<3;j++){
       const k=toFrame((mode==='seam'?seamFrames.indexOf(f):f)+j);
       engine.page(model.timeline[k].key).catch(()=>{});if(comparison)reference(k).catch(()=>{});
     }
   }
   function play(on){playing=!!on;last=performance.now();$('play').dataset.paused=String(!playing);$('play').setAttribute('aria-label',playing?'暂停':'播放')}
   async function seek(i){
     play(false);const f=wrap(Math.floor(i),n);
     if(mode==='seam'&&!seamFrames.includes(f)){exitSpecial();markers()}
     clock=mode==='seam'?seamFrames.indexOf(f):f;await show(f)
   }
   function step(delta){
     const pos=mode==='seam'?seamFrames.indexOf(desired):desired;
     return seek(toFrame(pos+delta));
   }
   function rate(v){speed=v;for(const btn of rates)btn.setAttribute('aria-pressed',String(+btn.dataset.rate===speed))}
   let busy=false;
   function tick(now){
     if(playing&&!document.hidden){
        clock=(clock+Math.max(0,now-last)*speed*fps/1000)%span();
        if(!busy&&toFrame(clock)!==frame){busy=true;show(toFrame(clock)).catch(fault).finally(()=>busy=false)}
     }
     last=now;requestAnimationFrame(tick)
   }
   function toggle(id,fn){
     const btn=$(id);btn.onclick=()=>{const on=btn.getAttribute('aria-pressed')!=='true';btn.setAttribute('aria-pressed',String(on));fn(on);show(desired).catch(fault)}
   }
   $('play').onclick=()=>play(!playing);$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
   $('seek').oninput=e=>seek(+e.target.value);$('seek').onpointerdown=()=>play(false);
   for(const btn of rates)btn.onclick=()=>rate(+btn.dataset.rate);
   toggle('bone',v=>bones=v);toggle('alpha',v=>{clear=v;$('right').classList.toggle('clean',v)});
   toggle('compare',v=>{restorePair=false;pair(v)});
   document.addEventListener('visibilitychange',()=>last=performance.now());
   document.addEventListener('keydown',e=>{
     if(e.metaKey||e.ctrlKey||e.altKey||e.target.tagName==='SELECT')return;
     if(e.key===' '&&e.target.tagName==='BUTTON')return;
     if(e.key==='['||e.key===']'){
       e.preventDefault();
       const list=model.keys,k=e.key==='['?(list.findLast(x=>x<desired)??list.at(-1)):(list.find(x=>x>desired)??list[0]);
       exitSpecial();markers();seek(k);return
     }
     const modeKey={k:'show',d:'detail',s:'seam',escape:'show'}[e.key.toLowerCase()];
     if(modeKey){e.preventDefault();choose(modeKey);return}
     const id={' ':'play',arrowleft:'prev',arrowright:'next',c:'compare',b:'bone',t:'alpha'}[e.key.toLowerCase()];
     if(id){e.preventDefault();$(id).click()}
   });
   function fault(e){play(false);$('loadnote').hidden=false;$('loadnote').textContent='无法显示 '+title(desired)+' · '+e.message;console.error(e)}
   const review={desk,choose,jump,get mode(){return mode},get focus(){return detailIndex},get span(){return span()}};
   window.motion={model,engine,seek,play,rate,shadow,reference,review,get ready(){return ready},get frame(){return frame},get draws(){return draws},get transparent(){return clear},get comparison(){return comparison},get bones(){return bones},get playing(){return playing},get speed(){return speed}};
   await show(0);$('loadnote').hidden=true;ready=true;play(true);requestAnimationFrame(tick);
 }catch(e){$('loadnote').hidden=false;$('loadnote').textContent='载入失败 · '+e.message;console.error(e)}
})();
