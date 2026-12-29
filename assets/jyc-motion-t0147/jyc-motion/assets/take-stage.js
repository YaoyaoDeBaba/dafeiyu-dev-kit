(async()=>{
'use strict';
const $=id=>document.getElementById(id);
const show=(id,s)=>{$(id).textContent=s};
const data=JSON.parse($('config').textContent);$('config').remove();
document.title=data.name+' · 逐式';
show('name',data.name);show('label0',data.base);show('label1',data.alt);show('base',data.base);show('alt',data.alt);
const active=(b,v)=>b.setAttribute('aria-pressed',String(v));
const btn=(id,text,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;$(id).append(b);return b};
const frame=f=>'F'+String(f).padStart(2,'0');
let which=-1,now=null,x=0,playing=false,last=0,shown=-1,view=0,raf=0,pending=-1;
const groups=[],buttons=[],modes=['pair','base','alt'];
const meta=s=>s.parts?'重绑 · '+Object.keys(s.parts.views).length+' 套拆件':Object.keys(s.items).length+' 张姿势 · '+s.slots.length+' 件挂件';
function error(err){pause();$('loading').hidden=false;show('loading','装配失败 · '+err.message);console.error(err)}
async function prepare(d,i){
  const engine=await boots[i](d),images={},pages=new Map(),t=d.take;
  await engine?.ready;
  const files=Object.entries(d.assets);
  const decode=async([key,url])=>{
    if(url.startsWith('plate:'))images[key]=engine.sheets[url.slice(6)];
    else{const im=new Image();im.src=url;await im.decode();images[key]=im}
  };
  for(let j=0;j<files.length;j+=5)await Promise.all(files.slice(j,j+5).map(decode));
  const run=d.preview?.run;
  if(engine&&!run){
    const ids=[...new Set(t.rows.map(e=>engine.pose(e.f).key))];
    for(let j=0;j<ids.length;j+=4)await Promise.all(ids.slice(j,j+4).map(async k=>pages.set(k,await engine.page(k))));
  }
  const player=createTakePlayer(d,images);
  const events=player.events(t.sheet),total=t.sheet.reduce((v,q)=>v+q.ticks,0);
  const describe=s=>s?meta(s):'原工程 · 骨骼';
  function art(ctx,b,e){
    const s=d.pair[b],z=engine&&!run?engine.pose(e.f):null,img=z?pages.get(z.key):null;
    if(s){
      const v=player.draw(ctx,s,e,true,!!s.parts);
      if(s.borrowSword){
        const offset=v.points.grip.map((a,j)=>a-e.points.grip[j]);
        engine.cloth.weapon(ctx,img,z,{a:{radius:22},offset},engine.lights,{vfx:'rig'});
      }
      return;
    }
    if(d.reference)engine.draw(ctx,img,z,{skin:false});
    else if(run){engine.clip.frame(e.f);ctx.drawImage(engine.R.surface,0,0)}
    else{
      const [x0,y0]=d.preview.rig.bounds;
      ctx.translate(x0,y0);engine.draw(ctx,img,z);
    }
  }
  return {t,events,total,art,player,meta:d.pair.map(describe),label:d.label,camera:d.camera,loop:d.loop};
}
function scene(canvas,look,e){
  const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  const ratio=Math.min(2.5,2400/rect.width,1660/rect.height),w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const g=canvas.getContext('2d'),[ax,ay,height]=now.camera;
  g.clearRect(0,0,w,h);g.save();
  // All actions use the same eye level and ground plane even when their
  // source projects have different resolutions and crop origins.
  const unit=Math.min(w/1390,h/1110);
  g.translate(w*.5,h*.79);
  g.save();g.scale(unit*(e.contact==='-'?245:295),unit*29);
  const shade=g.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'rgba(44,35,28,.30)');shade.addColorStop(1,'rgba(44,35,28,0)');
  g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
  const scale=unit*670/height;
  g.scale(scale,scale);g.translate(-ax,-ay);g.imageSmoothingQuality='high';now.art(g,look,e);g.restore();
}
function paint(force=false){
  if(!now)return;
  const tick=Math.min(now.total-1,Math.max(0,Math.floor(x)));
  if(!force&&shown===tick)return;
  shown=tick;
  const {row}=now.player.sample(now.t.sheet,tick,true);
  for(const j of [0,1])if(!$('pane'+j).hidden)scene($('art'+j),j,row);
  $('bar').value=tick;
  show('frame',frame(row.f));show('clock',(tick/now.t.fps).toFixed(3)+' / '+(now.total/now.t.fps).toFixed(3)+' s');
  for(const cue of now.events)cue.button.classList.toggle('past',cue.tick<=tick);
  for(const line of $('hits').children)line.classList.toggle('fired',Number(line.dataset.tick)<=tick);
}
function pause(){
  playing=false;cancelAnimationFrame(raf);show('play','播放');
}
function loop(time){
  if(!playing||!now)return;
  const dt=Math.max(0,time-last);last=Math.max(last,time);
  x+=dt*now.t.fps*Number($('speed').value)/1000;
  if(x>=now.total){
    if(!now.loop&&!$('repeat').checked)return choose(0);
    x%=now.total;
  }
  try{paint();raf=requestAnimationFrame(loop)}catch(e){error(e)}
}
function play(){
  if(!now)return;
  pause();playing=true;show('play','暂停');last=performance.now();raf=requestAnimationFrame(loop);
}
function go(tick){
  if(!now)return;
  pause();x=(tick+now.total)%now.total;paint();
}
function status(){
  const num=groups.filter(Boolean).length;
  show('status',num===buttons.length?'全部动作就绪　·　'+now.t.fps+' 拍 / 秒':'载入动作 '+num+' / '+buttons.length+'　·　可先操作已就绪的动作');
}
function choose(i){
  if(!groups[i]){
    pending=i;show('status','正在装配'+data.clips[i].label+'…');return;
  }
  pending=-1;pause();which=i;now=groups[i];x=0;
  for(const [j,b] of buttons.entries())active(b,j===i);
  show('action',now.label);show('meta0',now.meta[0]);show('meta1',now.meta[1]);
  $('bar').max=now.total-1;
  $('events').replaceChildren();$('hits').replaceChildren();
  const labels={hand:'换手',hit:'命中',contact:'支撑变化'};
  for(const cue of now.events){
    const b=btn('events',labels[cue.type]+' '+frame(cue.f),()=>go(cue.tick));
    b.className=cue.type;cue.button=b;
    if(cue.type==='hit'){
      const line=document.createElement('i');
      line.dataset.tick=cue.tick;
      line.style.left=(cue.tick/(now.total-1||1)*100)+'%';$('hits').append(line);
    }
  }
  if(!now.events.length){
    const n=document.createElement('span');n.className='faint';
    n.textContent=now.total+' 拍　·　'+now.t.sheet.length+' 格　·　'+(now.loop?'循环':'单次');$('events').append(n);
  }
  status();$('loading').hidden=true;paint(true);play();
}
function look(i){
  view=i;
  modes.forEach((k,j)=>active($(k),i===j));
  $('pane0').hidden=i===2;$('pane1').hidden=i===1;
  paint(true);
}
for(const [i,key] of modes.entries())$(key).onclick=()=>look(i);
$('paper').onchange=()=>{$('stage').dataset.paper=$('paper').value};
$('bar').oninput=()=>go(Number($('bar').value));
$('prev').onclick=()=>go(shown-1);$('next').onclick=()=>go(shown+1);
$('play').onclick=()=>playing?pause():play();
for(const [i,d] of data.clips.entries()){
  const b=btn('actions',d.label,()=>choose(i)),key=document.createElement('kbd');key.textContent=i+1;
  b.prepend(key);if(!d.loop)b.dataset.accent='warm';buttons.push(b);b.setAttribute('aria-busy','true');
}
document.addEventListener('keydown',ev=>{
  if(ev.ctrlKey||ev.metaKey||ev.altKey||ev.target.matches('select,input')||ev.repeat&&ev.code==='Space')return;
  const k={Space:'play',ArrowLeft:'prev',ArrowRight:'next'}[ev.code];
  if(k){ev.preventDefault();$(k).click()}
  else if(ev.code==='KeyC')look((view+1)%3);
  else if(/^Digit[1-9]$/.test(ev.code)&&buttons[Number(ev.key)-1])buttons[Number(ev.key)-1].click();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
new ResizeObserver(()=>paint(true)).observe($('stage'));
for(const [i,d] of data.clips.entries()){
  groups[i]=await prepare(d,i);
  buttons[i].setAttribute('aria-busy','false');
  if(i===0||pending===i)choose(i);
  else status();
}
})().catch(e=>{document.getElementById('loading').hidden=false;document.getElementById('loading').textContent='装配失败 · '+e.message;console.error(e)});
