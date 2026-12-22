(async function(){
 'use strict';
 const $=id=>document.getElementById(id);
 try{
   const {model,source,images,originals,light}=JSON.parse($('bundle').textContent);
   $('bundle').remove();
   const player=buildAttack(model,source),n=model.frames,fps=model.fps;
   const g=$('ink').getContext('2d',{willReadFrequently:true}),ref=$('reference').getContext('2d');
   const lights={};
   const decode=async url=>{
      if(typeof createImageBitmap==='function'){
        try{
           const i=url.indexOf(','),raw=atob(url.substring(i+1)),buf=new Uint8Array(raw.length);
           for(let k=0;k<buf.length;k++)buf[k]=raw.charCodeAt(k);
           return await createImageBitmap(new Blob([buf],{type:url.substring(5,url.indexOf(';'))}),{premultiplyAlpha:'premultiply'})
        }catch{}
      }
      const img=new Image();img.src=url;await img.decode();return img
   };
   // Keep a rolling window instead of 70 full atlases plus 96 decoded references.
   function cache(files){
      const items=new Map();
      function want(k){
         let entry=items.get(k);if(entry)return entry;
         entry={};items.set(k,entry);
         entry.ready=decode(files[k]).then(im=>{entry.im=im;return im});
         return entry
      }
      function preload(seq){
         const set=new Set(seq);
         for(const [k,m]of items)if(!set.has(k)&&m.im){items.delete(k);m.im.close?.()}
         for(let k of set)want(k)
      }
      return {want,preload,items}
   }
   let oldRatio=0;
   const refresh=()=>{
     const box=$('right').getBoundingClientRect(),ratio=box.width/box.height;
     if(!Number.isFinite(ratio)||!ratio||Math.abs(oldRatio-ratio)<.009)return;
     const paper=paperStage(ratio);paper.id='back';$('back').replaceWith(paper);oldRatio=ratio;
   };
   refresh();new ResizeObserver(refresh).observe($('right'));
   const rates=[...document.querySelectorAll('[data-rate]')],meter=$('ticks'),beats=[...document.querySelectorAll('[data-beat]')];
   const atlas=cache(images),refs=cache(originals);
   let frame=0,clock=0,last=0,speed=1,playing=false,comparison=false,bones=false,clear=false,film=false,request=0,pending=false,draws=0;
   meter.innerHTML=Array.from({length:n},(_,i)=>[10,82].includes(i)?'<b data-key="change"></b>':[24,46,58,70].includes(i)?'<b data-key="strike"></b>':'<b></b>').join('');
   const preload=i=>{
     const v=[-1,0,1,2,3,4,5,6,7,8].map(k=>(i+k+n)%n);
     atlas.preload(v.map(f=>player.keys(f)));
     refs.preload(comparison?v:[])
   };
   function paint(i,p,image,original){
     frame=i;draws++;pending=false;
     g.resetTransform();g.clearRect(0,0,player.w,player.h);
     if(!clear)footShade(g,p);
     player.draw(g,image,p,lights,{vfx:film?'film':'rig'});
     if(bones)overlay(g,p);
     if(comparison&&original){ref.clearRect(0,0,player.w,player.h);ref.drawImage(original,player.x0,player.y0,1112,834)}
     $('count').textContent='第 '+(i+1)+' / '+n+' 帧';
     $('mark').textContent='F'+String(i).padStart(2,'0');
     $('move').textContent=shotName(i);
     $('status').textContent=(p.e.channel==='A'?'右手持刀':'左手持刀')+' · '+(film?'原片刀光':'原版刀光');
     $('seek').value=i;$('seek').setAttribute('aria-valuetext','原片 F'+i);
     for(let x of beats)x.setAttribute('aria-current',+x.dataset.beat===i?'true':'false');
     meter.style.setProperty('--progress',100*i/(n-1)+'%');
     preload(i);
   }
   async function show(f){
      const id=++request,i=player.wrap(f),z=player.pose(i),a=atlas.want(z.view.f),b=comparison&&refs.want(i);
      pending=true;
      if(!a.im||b&&!b.im)await Promise.all([a.ready,b&&b.ready]);
      if(request!==id)return;
      paint(i,z,a.im,b?.im);
   }
   function play(on){
      playing=on;last=performance.now();$('play').dataset.paused=String(!playing);
      $('play').setAttribute('aria-label',playing?'暂停':'播放');
   }
   async function seek(f){play(false);clock=player.wrap(Math.round(f));await show(clock)}
   function rate(v){speed=v;for(const b of rates)b.setAttribute('aria-pressed',String(+b.dataset.rate===speed))}
   function tick(now){
      if(playing&&!document.hidden&&!pending){
        clock=(clock+Math.max(0,now-last)*speed*fps/1000)%n;
        if(Math.floor(clock)!==frame)show(Math.floor(clock))
      }
      last=now;requestAnimationFrame(tick)
   }
   function switcher(id,change){
      const button=$(id);
      button.onclick=async()=>{const on=button.getAttribute('aria-pressed')!=='true';button.setAttribute('aria-pressed',String(on));change(on);await show(frame)}
   }
   $('play').onclick=()=>play(!playing);$('prev').onclick=()=>seek(frame-1);$('next').onclick=()=>seek(frame+1);
   $('seek').oninput=e=>seek(+e.target.value);$('seek').onpointerdown=()=>play(false);
   for(const b of rates)b.onclick=()=>rate(+b.dataset.rate);
   for(const b of beats)b.onclick=()=>seek(+b.dataset.beat);
   switcher('bone',v=>bones=v);
   switcher('alpha',v=>{clear=v;$('right').classList.toggle('clean',v)});
   switcher('compare',v=>{comparison=v;$('stage').classList.toggle('compare',v)});
   switcher('lights',v=>{film=v;$('lights').textContent=v?'原片刀光':'原版刀光'});
   document.addEventListener('visibilitychange',()=>{last=performance.now()});
   document.addEventListener('keydown',e=>{
     if(e.metaKey||e.ctrlKey||e.altKey)return;
     const key=e.key.toLowerCase();
     const b={' ':'play',arrowleft:'prev',arrowright:'next',c:'compare',b:'bone',t:'alpha',l:'lights'}[key];
     if(b){e.preventDefault();$(b).click()}
     if(/^[1-4]$/.test(key))seek([24,46,58,70][key-1])
   });
   window.addEventListener('unhandledrejection',e=>{$('loadnote').hidden=false;$('loadnote').textContent=String(e.reason)});
   preload(0);
   await Promise.all(Object.entries(light).map(async([name,url])=>{lights[name]=await decode(url)}));
   await show(0);$('loadnote').hidden=true;
   window.motion={player,model,source,lights,seek,play,rate,atlas,refs,get frame(){return frame},get draws(){return draws},get ready(){return !pending},get speed(){return speed}};
   play(true);requestAnimationFrame(tick);
 }catch(e){$('loadnote').hidden=false;$('loadnote').textContent='载入失败 · '+e.message;console.error(e)}
})();
