(async function(){
 'use strict';
 const $=id=>document.getElementById(id);
 try{
   const bundle=JSON.parse($('bundle').textContent);$('bundle').remove();
   const {model,originals,images,feet}=bundle;
   const phase=model.take.cycle,first=phase.start,n=phase.endExclusive-first,fps=model.take.fps;
   const pack=await load(model,images),{R,clip}=pack;
   const surface=$('ink'),g=surface.getContext('2d'),ref=$('reference').getContext('2d');
   let oldRatio=0;
   const refresh=()=>{
     const box=$('right').getBoundingClientRect(),ratio=box.width/box.height;
     if(!Number.isFinite(ratio)||!ratio||Math.abs(oldRatio-ratio)<.01)return;
     const paper=paperStage(ratio);paper.id='back';$('back').replaceWith(paper);oldRatio=ratio;
   };
   refresh();new ResizeObserver(refresh).observe($('right'));
   const rateButtons=[...document.querySelectorAll('[data-rate]')],meter=$('ticks');
   let frame=0,clock=0,last=0,speed=1,playing=true,comparison=false,bones=false,clear=false,refReady=false;
   const refs={};
   meter.innerHTML='<b></b>'.repeat(n);
   function show(i){
      frame=((i%n)+n)%n;
      const f=frame+first;
      const pose=clip.frame(f);
      g.clearRect(0,0,800,692);
      if(!clear)footShade(g,{...pose.b,feet:feet[f],contact:model.contacts[f]});
      g.drawImage(R.surface,-190,-72);
      if(bones)overlay(g,pose.b,model);
      if(comparison&&refReady)ref.drawImage(refs[f],0,0);
      $('count').textContent='第 '+String(frame+1).padStart(2,'0')+' / '+n+' 帧';
      $('mark').textContent='F'+f;
      $('seek').value=frame;$('seek').setAttribute('aria-valuetext','原片 F'+f);
      meter.style.setProperty('--progress',100*frame/(n-1)+'%');
   }
   function play(enabled){
      playing=enabled;last=performance.now();$('play').dataset.paused=String(!playing);
      $('play').setAttribute('aria-label',playing?'暂停':'播放');
   }
   function seek(i){play(false);clock=((i%n)+n)%n;show(clock)}
   function rate(v){speed=v;for(const b of rateButtons)b.setAttribute('aria-pressed',String(+b.dataset.rate===speed))}
   function tick(now){
      if(playing&&!document.hidden){
        clock=(clock+Math.max(0,now-last)*speed*fps/1000)%n;
        const index=Math.floor(clock);
        if(index!==frame)show(index)
      }
      last=now;requestAnimationFrame(tick)
   }
   function switcher(id,change){
      const button=$(id);
      button.onclick=()=>{const on=button.getAttribute('aria-pressed')!=='true';button.setAttribute('aria-pressed',String(on));change(on);show(frame)}
   }
   $('play').onclick=()=>play(!playing);$('prev').onclick=()=>seek(frame-1);$('next').onclick=()=>seek(frame+1);
   $('seek').oninput=e=>seek(+e.target.value);$('seek').onpointerdown=()=>play(false);
   for(const b of rateButtons)b.onclick=()=>rate(+b.dataset.rate);
   switcher('bone',v=>bones=v);
   switcher('alpha',v=>{clear=v;$('right').classList.toggle('clean',v)});
   switcher('compare',v=>{comparison=v;$('stage').classList.toggle('compare',v)});
   document.addEventListener('visibilitychange',()=>{last=performance.now()});
   document.addEventListener('keydown',e=>{
     if(e.metaKey||e.ctrlKey||e.altKey)return;
     const key=e.key.toLowerCase();
     const b={' ':'play',arrowleft:'prev',arrowright:'next',c:'compare',b:'bone',t:'alpha'}[key];
     if(b){e.preventDefault();$(b).click()}
   });
   window.motion={model,pack,seek,play,rate,get frame(){return frame},get paired(){return refReady}};
   show(0);$('loadnote').hidden=true;
   play(true);requestAnimationFrame(tick);
   await Promise.all(Object.entries(originals).map(async([f,url])=>{const img=new Image();img.src=url;await img.decode();refs[f]=img}));
   refReady=true;if(comparison)show(frame)
 }catch(e){$('loadnote').hidden=false;$('loadnote').textContent='载入失败 · '+e.message;console.error(e)}
})();
