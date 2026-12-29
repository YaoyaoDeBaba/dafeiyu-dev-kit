(async()=>{
'use strict';
const $=id=>document.getElementById(id), data=JSON.parse($('data').textContent);
$('data').remove();
const {take:t,skins,reference,focus}=data,first=t.rows[0].f,last=t.rows.at(-1).f,[W,H]=t.size;
const images={},player=createTakePlayer(data,images),engine=reference?wardrobeEngine(reference):null;
const ref=data.preview,source=ref?(ref.run?await load(ref.rig,ref.images):actorEngine(ref.rig,ref.images)):null;
const stock=reference?.model.skin,baseline=structuredClone(t.sheet), raw=skins.map(s=>s.raw);
const original=s=>s==='base'||s==='rig',label=f=>'F'+String(f).padStart(2,'0');
const show=(id,text)=>{$(id).textContent=text};
const active=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
const on=id=>$(id).getAttribute('aria-pressed')==='true';
const button=(text,fn,cls='')=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;b.className=cls;return b};
function download(name,blob){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
const save=(name,obj)=>download(name,new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));
const indexed=skins.flatMap((s,i)=>[
  [String(i),s.name+' · '+(s.track.length?'整图':'挂件')],
  ...(s.parts?[['parts'+i,s.name+' · 自动重绑']]:[]),
  ...(s.raw.some((v,j)=>v.id!==s.track[j].id)?[['raw'+i,s.name+' · 初次选图']]:[])]);
const clips=data.comparisons??[];
const options=[...(engine?[['base','默认装 · 骨骼'],['rig','龙铠 · 骨骼参考']]:source?[['source','原工程 · 骨骼']]:[]),...indexed,['pose','动作骨架'],
  ...clips.map((v,i)=>['clip'+i,'视频 · '+v.name])];
for(const id of ['a','b'])for(const [key,name] of options)$(id).add(new Option(name,key));
$('a').value=engine?'base':source?'source':'pose';
$('b').value=skins[0]?.parts?'parts0':indexed[0]?.[0]??(engine?'rig':'pose');
if(!source&&!engine&&!skins.length&&!clips.length){
  $('panes').style.gridTemplateColumns='1fr';$('panes').lastElementChild.hidden=true;
}
const padX=engine||skins.length?Math.round(.106*W):0,padY=engine||skins.length?Math.round(.08*H):0;
for(const key of ['ca','cb']){$(key).width=W+2*padX;$(key).height=H+2*padY}
show('title',t.name);document.title=t.name+' · 逐式';
for(const [v,title] of [[t.rows.length,'时刻'],[t.sheet.length,'关键姿势'],[t.rows.filter(x=>x.hits?.length).length,'命中时刻']]){
  const span=document.createElement('span'),b=document.createElement('span');b.className='num';b.textContent=v;span.append(b,title);$('metrics').append(span);
}
show('fps',t.fps);show('origin',(engine?'默认装和龙铠骨骼参考来自 T0153 的原生骨架、图集与刀光。':'')+
  (skins.length?'整图和挂件直接按动作表绑定。用图数量 '+Object.keys(data.assets).length+'。':'')+
  (skins.some(s=>s.borrowSword)?'整图版借用原攻击剑层，保持原剑方向和长度，在新拳心对齐，未重做遮挡。独立素材包只含另配的武器挂件。':'')+
  (clips.length?'视频按设定的起始帧和帧率定位，仅作静音对照。解码可能落后，暂停等画面更新后再检查。原片武器和背景不能在这里切换。':'')+
  '动作来源 '+t.source+'，坐标以左上角为原点。');
let tick=0,sheet=[],total=0,range=[first,last],playing=false,began=0,previous=-1,serial=0,lastEntry=-1,actual=first;
let fixes=skins.map(s=>Object.fromEntries(s.track.flatMap((x,i)=>x.method==='override'?[[i+first,x.id]]:[]))),review=0;
const selected=()=>player.sample(sheet,tick,$('mode').value==='dense');
function pivot(f){
  let k=0;
  for(const [i,s] of sheet.entries()){
    const end=sheet[i+1]?.f??range[1]+1;
    if(f<end)return Math.min(total-1,k+Math.ceil(Math.max(0,f-s.f)*s.ticks/(end-s.f)));
    k+=s.ticks;
  }
  return total-1;
}
function jump(f){
  pause();
  if(f<range[0]||f>range[1])setRange(false);
  $('mode').value='dense';seek(pivot(f));
  $('panes').scrollIntoView({block:'center'});
  if(selected().row.f!==f)show('notice','该时刻已被压缩，先还原节奏再核对。');
}
function rebuild(){
  sheet=t.sheet.filter(e=>e.f>=range[0]&&e.f<=range[1]);
  const track=$('track');track.replaceChildren();total=0;
  for(const s of sheet){
    const info=t.rows[s.f-first],start=total;
    const b=button(s.ticks>1?String(s.f):'',()=>{pause();seek(start)},info.hits?.length?'hit':'');
    b.style.flex=s.ticks+' 1 0%';b.title=label(s.f)+' · '+s.ticks+' 拍';b.setAttribute('aria-label',b.title);
    track.append(b);total+=s.ticks;
  }
  $('seek').max=total-1;
  const events=$('events');events.replaceChildren();
  const names={hand:'换手',contact:'支撑',hit:'命中'};
  for(const cue of player.events(sheet)){
    const b=button(names[cue.type]+' '+label(cue.f),()=>{pause();seek(cue.tick)},cue.type);
    b.title=(cue.tick/t.fps).toFixed(3)+' 秒';events.append(b);
  }
  const n=document.createElement('small');n.textContent=sheet.length+' 格 / '+total+' 拍 · '+(total/t.fps).toFixed(3)+' 秒';events.append(n);
  show('duration','本段 '+(total/t.fps).toFixed(3)+' 秒');lastEntry=-1;
}
function setRange(use){
  pause();range=use?focus:[first,last];active('focus',use);active('all',!use);rebuild();seek(0);
}
function skeleton(g,p,armed){
  g.save();g.lineCap='round';g.lineJoin='round';
  const chain=(keys,color)=>{
    const pts=keys.map(k=>p[k]).filter(Boolean);
    if(!pts.length)return;
    g.beginPath();pts.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));
    g.lineWidth=8;g.strokeStyle='#152728be';g.stroke();g.lineWidth=4;g.strokeStyle=color;g.stroke();
    for(const q of pts){g.beginPath();g.arc(...q,7,0,Math.PI*2);g.fillStyle=color;g.fill();g.lineWidth=3;g.strokeStyle='#173537';g.stroke()}
  };
  chain(['belt','neck','chin','eye'],'#fffcec');
  for(const s of ['A','B']){
    const col=s==='A'?'#f8ca74':'#52d6ca';
    chain(['belt','hip'+s,'knee'+s,'ankle'+s,'sole'+s],col);
    chain(['neck','shoulder'+s,'elbow'+s,'wrist'+s,p['grip'+s]?'grip'+s:'palm'+s],col);
  }
  if(armed)chain(['pommel','grip','hilt','tip'],'#fa7638');g.restore();
}
// One outstanding seek per pane. Coalesce intervening ticks, but always
// paint the final requested frame after a pause or scrub.
const monitors={};
function present(side,k,e){
  const clip=clips[Number(k.slice(4))],canvas=$('c'+side),g=canvas.getContext('2d');
  const note=msg=>show('meta'+side.toUpperCase(),msg);
  show('type'+side.toUpperCase(),'仅作对照');
  if(monitors[side]?.id!==k){
    g.clearRect(0,0,canvas.width,canvas.height);
    const video=document.createElement('video');
    const m=monitors[side]={id:k,video,busy:null,want:null,shown:null};
    const visible=()=>monitors[side]===m&&$(side).value===k;
    video.muted=true;video.playsInline=true;video.preload='auto';
    m.update=()=>{
      if(!visible()||m.busy!==null||m.want===null)return;
      if(video.error){note('该视频无法解码，请使用支持此 MP4 的浏览器');return}
      if(video.readyState<1){note('读取本地对照片…');return}
      const sec=(m.want+.35)/clip.fps;
      if(sec>=video.duration){g.clearRect(0,0,canvas.width,canvas.height);m.shown=null;note('超出对照视频时长');return}
      if(m.want===m.shown)return;
      m.busy=m.want;
      note('正在定位视频第 '+m.want+' 帧');
      video.currentTime=sec;
    };
    video.onloadedmetadata=m.update;
    video.onerror=()=>{if(visible()){note('该视频无法解码，请使用支持此 MP4 的浏览器');m.busy=null}};
    video.onseeked=()=>{
      if(!visible()||m.busy===null)return;
      if(playing||m.want===m.busy){
        const s=Math.min(W/video.videoWidth,H/video.videoHeight),w=video.videoWidth*s,h=video.videoHeight*s;
        g.clearRect(0,0,canvas.width,canvas.height);
        g.drawImage(video,padX+(W-w)/2,padY+(H-h)/2,w,h);
        m.shown=m.busy;
        note('视频第 '+m.shown+' 帧　·　'+(m.shown/clip.fps).toFixed(3)+' s　·　静音');
      }
      m.busy=null;m.update();
    };
    video.src=clip.src;
  }
  const m=monitors[side];
  m.want=clip.firstFrame+e.f-first;
  m.update();
}
function render(side,e,z,img){
  const k=$(side).value,parts=k.startsWith('parts'),unfixed=k.startsWith('raw');
  if(k.startsWith('clip'))return present(side,k,e);
  if(monitors[side])delete monitors[side];
  const item=skins[k.replace(/^(parts|raw)/,'')],s=unfixed?{...item,track:item.raw}:item;
  const ctx=$('c'+side).getContext('2d'),armed=on('sword');
  ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);ctx.save();ctx.translate(padX,padY);ctx.imageSmoothingQuality='high';
  let points=e.points,meta='',kind='';
  const resolved=s?(parts?player.body(s,e):player.resolve(s,e)):null;
  if(resolved)points=resolved.points;
  if(k==='rig'){const r=engine.cloth.resolve(z);points={...r.joints,grip:r.grip}}
  if(on('zoom')){
    const [x,y]=points.grip??points.belt??[W/2,H/2];ctx.translate(W/2,H/2);ctx.scale(2.25,2.25);ctx.translate(-x,-y);
  }
  if(original(k)){
    // The sampled base contains occlusions under the native blade. Keep its
    // source intact when hiding optional attachments on the target outfit.
    engine.draw(ctx,img,z,{skin:k==='rig',excludeWeapon:k==='rig'&&!armed});
    if(on('guide')&&k==='rig')engine.cloth.overlay(ctx,z);
    meta=k==='rig'?stock.samples[e.f].view+' · 拆件':'原姿势 '+label(z.key);
    kind=k==='rig'?'历史对照':'基线 · 保留原武器';
  }else if(k==='source'){
    if(ref.run){source.clip.frame(e.f);ctx.drawImage(source.R.surface,0,0)}
    else{ctx.save();ctx.translate(ref.rig.bounds[0],ref.rig.bounds[1]);source.draw(ctx,img,z);ctx.restore()}
    meta='工程姿势 '+e.key;kind='原始拆件 · 含原武器';
  }else if(s){
    const drawn=player.draw(ctx,s,e,armed,parts);
    if(s.borrowSword&&armed){
      const offset=points.grip.map((v,i)=>v-e.points.grip[i]);
      engine.cloth.weapon(ctx,img,z,{a:{radius:22},offset},engine.lights,{vfx:'rig'});
    }
    meta=drawn.link?drawn.link.id+' · '+({anchor:'已指定',matched:'自动匹配',override:'已改选'})[drawn.link.method]:'独立挂件';
    if(parts)meta=drawn.r.a.view+' · '+drawn.r.pieces.length+' 个部件';
    kind=parts?'重算关节与脚底':Object.keys(s.items).length+' 张整图 · '+(s.borrowSword?'原剑':s.slots.length+' 挂件');
  }else{kind='姿势导引';meta=e.contact?'接地 '+e.contact:'关节位置'}
  if(k==='pose'||(on('guide')&&k!=='rig'))skeleton(ctx,points,armed);
  ctx.restore();
  const grip=points.grip?'握点 '+points.grip.map(Math.round).join(', '):'';
  show('meta'+side.toUpperCase(),meta+(grip?'　·　'+grip:''));show('type'+side.toUpperCase(),kind);
}
const diff=(v,i)=>stock?stock.samples[first+i].view!==v.id:v.errorPx>H*.05;
const repairPlan=createTakeMatcher((ok,why)=>{if(!ok)throw Error(why)}).repairs;
function redrawAdvice(){
  const s=[$('b').value,$('a').value].map(k=>skins[k.replace(/^(?:parts|raw)/,'')]).find(v=>v?.track?.length&&!v.temporary);
  $('repairs').hidden=!s;if(!s)return;
  const plan=repairPlan(t,s),{cards,reuse,targets,manual}=plan;
  show('repairCount',s.name+'　先试已有图 '+reuse.length+' 处　·　'+targets.length+' 个时刻建议试画 '+cards.length+' 张');
  show('repairNote','提示阈值 '+plan.thresholdPx+' px。已指定改选 '+manual.length+' 处。按当前整图选用记录统计，覆盖全段。');
  const mark=$('repairKeys'),tools=$('repairCards');mark.replaceChildren();tools.replaceChildren();
  for(const q of reuse)mark.append(button(label(q.f)+' 可试 '+q.to,()=>jump(q.f)));
  for(const q of cards){
    const range=q.frames.length>1?' · 看 '+q.frames[0]+'–'+q.frames.at(-1):'';
    const b=button(label(q.at)+range,()=>jump(q.at));b.title='原偏差 '+q.errorPx+' px';mark.append(b);
  }
  const remaining=cards.map(c=>c.at);
  while(remaining.length){
    const group=remaining.splice(0,remaining.length>=4?4:remaining.length>=2?2:1);
    tools.append(button('下载底稿 '+group.map(label).join(' / '),()=>{
      pause();$('fitFrames').value=group.join(' ');pairCard(group).catch(report);
    },'solid'));
  }
  tools.append(button('下载复核清单',()=>save('repairs.json',{schema:'dafeiyu/repairs-1',sourceSHA256:t.sourceSHA256,outfits:[plan]})));
}
function audit(){
  redrawAdvice();
  review=[$('b').value,$('a').value].find(k=>skins[k]?.track.length&&!skins[k].temporary);
  const s=skins[review];$('audit').hidden=!s;if(!s)return;
  const comparison=stock&&s.borrowSword;
  const mismatched=raw[review].filter((v,i)=>comparison?diff(v,i):v.errorPx>H*.05).length;
  show('stats',(comparison?'初次选图与旧版不同 ':'参考姿势偏差较大 ')+mismatched+' / '+t.rows.length+'　·　改选 '+Object.keys(fixes[review]).length);
  show('reason',comparison?'按钮列出初次匹配与旧版分歧。旧版是参考，选图相同也需要检查脚底、握剑与遮挡。先点击帧号，改选会立即预览，保存后可在下一批复用。':'偏差为默认装关节相对腰部的加权距离，超过画布高度 5% 时列入复核。仅作提示。');
  $('differences').replaceChildren();
  raw[review].forEach((v,i)=>{
    if((comparison?diff(v,i):v.errorPx>H*.05)||fixes[review][i+first]){
      const b=button(label(i+first),()=>jump(i+first),'mini'+(fixes[review][i+first]?' changed':''));
      b.title=v.id+(comparison?' / 旧版 '+stock.samples[i+first].view:'');$('differences').append(b);
    }
  });
}
function populate(e){
  const s=skins[review];if(!s)return;
  const link=s.track[e.f-first];
  $('pick').replaceChildren();
  for(const [key,item] of Object.entries(s.items)){
    if(t.rows[item.at-first].hand===e.hand)$('pick').add(new Option(key+' · '+label(item.at),key));
  }
  $('pick').value=link.id;
  show('pickInfo',label(e.f)+'　'+s.name+' '+link.id+(stock&&s.borrowSword?'　/　旧版 '+stock.samples[e.f].view:''));
}
async function draw(){
  const ticket=++serial,{row:e,entry}=selected();
  const native=engine??(ref&&!ref.run?source:null);
  const z=native?.pose(e.f),img=z?await native.page(z.key):null;
  if(ticket!==serial)return;
  actual=e.f;
  render('a',e,z,img);render('b',e,z,img);
  show('frame',label(e.f));
  show('time',(tick/t.fps).toFixed(3)+' s'+'　'+(e.hand?'握持 '+e.hand:''));
  show('cue',e.hits?.length?'命中 '+e.hits.join(' / '):e.label||'');
  $('seek').value=tick;
  if(lastEntry!==entry){
    if(lastEntry>=0)$('track').children[lastEntry]?.classList.remove('now');
    $('track').children[entry].classList.add('now');
    lastEntry=entry;show('exposure',label(sheet[entry].f));$('ticks').value=sheet[entry].ticks;
  }
  if(!playing)populate(e);
}
function report(err){pause();show('notice',String(err));$('loading').hidden=false;show('loading','显示失败 · '+err.message);console.error(err)}
function seek(n){tick=(n+total)%total;draw().catch(report)}
function pause(){playing=false;show('play','播放');$('correction').hidden=false;populate(t.rows[actual-first])}
let raf=0;
function loop(){
  if(!playing)return;
  const index=Math.floor((performance.now()-began)*t.fps*Number($('speed').value)/1000)%total;
  if(index!==previous){previous=index;seek(index)}
  raf=requestAnimationFrame(loop);
}
function toggle(){
  if(playing)return pause();
  cancelAnimationFrame(raf);playing=true;previous=-1;$('correction').hidden=true;
  began=performance.now()-tick*1000/(t.fps*Number($('speed').value));show('play','暂停');loop();
}
$('play').onclick=toggle;$('next').onclick=()=>{pause();seek(tick+1)};$('prev').onclick=()=>{pause();seek(tick-1)};
$('seek').oninput=()=>{pause();seek(+$('seek').value)};
$('speed').onchange=()=>{if(playing){pause();toggle()}};
for(const k of ['a','b','mode'])$(k).onchange=()=>{audit();seek(tick)};
$('bg').onchange=()=>{$('panes').classList.remove('dark','alpha');if($('bg').value)$('panes').classList.add($('bg').value)};
for(const k of ['guide','sword','zoom'])$(k).onclick=()=>{active(k,!on(k));$('panes').classList.toggle('zoom',on('zoom'));seek(tick)};
for(const c of ['ca','cb'])$(c).onclick=()=>$('zoom').click();
$('focus').hidden=$('all').hidden=!focus;
if(focus)show('focus',focus[0]===14&&focus[1]===26?'第一刀':'选段');
$('focus').onclick=()=>setRange(true);$('all').onclick=()=>setRange(false);
$('retime').onclick=()=>{
  pause();const v=Number($('ticks').value),s=sheet[selected().entry];
  if(!s||!Number.isInteger(v)||v<1||v>4096||t.sheet.reduce((n,r)=>n+r.ticks,0)-s.ticks+v>32768)return alert('停留需为 1–4096 的整数，全片最多 32768 拍');
  s.ticks=v;rebuild();seek(pivot(s.f));
};
$('reset').onclick=()=>{pause();t.sheet=structuredClone(baseline);rebuild();seek(0)};
$('save').onclick=()=>save('take.json',t);
// The card is independent of the comparison outfit and zoom.
async function pairCard(frames){
  const c=document.createElement('canvas'),cols=Math.min(frames.length,2);
  const scale=Math.min(1,2048/W,2048/H);
  const w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale));
  c.width=w*cols;c.height=h*Math.ceil(frames.length/cols);
  const g=c.getContext('2d');g.fillStyle='#f6f5ef';g.fillRect(0,0,c.width,c.height);
  for(const [i,f] of frames.entries()){
    const e=t.rows[f-first];
    g.save();g.translate((i%cols)*w,Math.floor(i/cols)*h);g.scale(w/W,h/H);
    g.beginPath();g.rect(0,0,W,H);g.clip();
    if(engine){
      const z=engine.pose(e.f);engine.draw(g,await engine.page(z.key),z,{skin:false});
    }else if(ref?.run){source.clip.frame(e.f);g.drawImage(source.R.surface,0,0)}
    else if(source){
      const z=source.pose(e.f);g.translate(ref.rig.bounds[0],ref.rig.bounds[1]);source.draw(g,await source.page(z.key),z);
    }else skeleton(g,e.points,true);
    g.restore();
  }
  c.toBlob(b=>download('pose-'+frames.map(label).join('-')+'.png',b));
}
$('card').onclick=()=>{
  pause();const i=selected().entry;
  pairCard(sheet.slice(i,i+2).map(s=>s.f)).catch(report);
};
$('framePng').onclick=()=>{
  pause();
  const m=monitors.b;
  if(m&&m.want!==m.shown)return alert('视频帧尚未就绪。');
  $('cb').toBlob(b=>download(label(actual)+'.png',b));
};
$('apply').onclick=()=>{
  const s=skins[review],id=$('pick').value;
  pause();
  if(!s?.items[id])return;
  fixes[review][actual]=id;
  s.track[actual-first]={id,method:'override'};audit();seek(tick);
  show('notice','整图已更新。若使用拆件，请导出改选记录，并在下一批通过 corrections 重新计算重绑。');
};
$('undo').onclick=()=>{pause();delete fixes[review][actual];skins[review].track[actual-first]=raw[review][actual-first];audit();seek(tick)};
$('export').onclick=()=>save('pose-fixes.json',{schema:'dafeiyu/pose-fixes-1',sourceSHA256:t.sourceSHA256,skinSHA256:skins[review].sha256,use:fixes[review]});
document.addEventListener('keydown',ev=>{
  if(ev.target.matches('select,input,textarea')||ev.ctrlKey||ev.altKey||ev.metaKey)return;
  const b={Space:'play',ArrowRight:'next',ArrowLeft:'prev'}[ev.code];
  if(b){ev.preventDefault();$(b).click()}
});
await Promise.all([engine?.ready,...Object.entries(data.assets).map(async([k,url])=>{
  if(url.startsWith('plate:')){await engine.ready;images[k]=engine.sheets[url.slice(6)];return}
  const im=new Image();im.src=url;await im.decode();images[k]=im;
})]);
if(engine||ref&&!ref.run){
  const native=engine??source;
  // Keep the working clip hot. The stock viewer's six-page cache is sized for
  // a single stream, so load the distinct pages once for deterministic scrubs.
  const pages=new Map(),load=native.page;
  for(const k of new Set(t.rows.map(e=>native.pose(e.f).key)))pages.set(k,await load(k));
  native.page=k=>pages.get(k);
}
let fittingIndex=-1;
attachTakeFitter({$,t,skins,images,player,pairCard,save,pause,selected,getSheet:()=>sheet,skeleton,show,preview(s){
  if(fittingIndex===-1){
    fittingIndex=skins.length;
    for(const id of ['a','b'])$(id).add(new Option('试装草稿',String(fittingIndex)));
  }
  skins[fittingIndex]=s;raw[fittingIndex]=s.raw;fixes[fittingIndex]={};
  $('b').value=String(fittingIndex);audit();seek(tick);toggle();
}});
audit();setRange(false);
const start=focus?focus[0]:t.rows.find(e=>e.hits?.length)?.f??first;
tick=pivot(start);await draw();$('loading').hidden=true;
})().catch(e=>{document.getElementById('loading').textContent='加载失败 · '+e.message;console.error(e)});
