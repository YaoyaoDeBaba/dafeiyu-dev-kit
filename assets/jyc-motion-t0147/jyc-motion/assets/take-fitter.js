// Local PNG desk. Original PNGs stay intact. All coordinates are local to a
// single cell, including grip anchors and the offsets calibrated on the stage.
function attachTakeFitter({$,t,skins,images,player,pairCard,save,pause,selected,getSheet,skeleton,preview,show}){
  const first=t.rows[0].f,[W,H]=t.size;
  const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
  const match=createTakeMatcher(assert);
  const sample=skins.find(s=>Object.keys(s.items).length&&Object.values(s.items).every(x=>x.rect&&!x.overlays&&x.align==='belt'));
  const wardrobe=skins.find(s=>s.slots.length);
  const entries=new Map(),files=new Map();
  let current=null,serial=0;
  $('fitExample').hidden=!sample;$('fitProps').hidden=!wardrobe;
  const frame=f=>t.rows[f-first];
  const say=(msg,error=false)=>{$('fitStatus').classList.toggle('bad',error);show('fitStatus',msg)};
  const handle=async fn=>{try{await fn()}catch(err){say(err.message,true)}};
  const call=(id,fn)=>$(id).onclick=()=>handle(fn);
  const record=()=>entries.get(current);
  const key=()=>{const k=$('fitPoint').value;return k==='grip'?'grip'+(frame(current).hand||''):k};
  const note='保存后把原 PNG 与服装 JSON 放在一起。';
  const tone={belt:'#198c87',soleA:'#d45131',soleB:'#4645c8',eye:'#af487e',grip:'#b86405'};
  function range(){
    const a=$('fitFrames').value.trim().split(/[\s,，、]+/).map(s=>/^F?\d+$/i.test(s)?Number(s.replace(/^F/i,'')):NaN);
    assert([1,2,4].includes(a.length)&&new Set(a).size===a.length&&a.every(f=>frame(f)),'请填 1、2 或 4 个有效的 F 编号，不要重复。');
    return a;
  }
  function fill(){
    const a=getSheet().slice(selected().entry,selected().entry+4).map(q=>q.f);
    $('fitFrames').value=a.slice(0,a.length===3?2:4).join(' ');
  }
  $('fitForm').addEventListener('toggle',()=>{if($('fitForm').open){pause();if(!$('fitFrames').value)fill()}});
  call('fitFill',fill);
  call('fitCard',async()=>{pause();await pairCard(range());say('已导出姿势卡。请按相同格序返回透明 PNG。')});
  const propList=()=>wardrobe&&$('fitSlots').checked?wardrobe.slots:[];
  function draw(){
    if(!record())return;
    const item=record(),{pins,image,rect}=item,[,,w,h]=rect,pic=$('fitPhoto'),e=frame(current);
    const scale=Math.min(1,1400/w,1200/h);
    pic.width=Math.max(1,Math.round(w*scale));pic.height=Math.max(1,Math.round(h*scale));
    const g=pic.getContext('2d');
    g.scale(pic.width/w,pic.height/h);
    g.drawImage(images[image],...rect,0,0,w,h);
    const r=Math.max(w,h)/77;
    for(const [k,v] of Object.entries(pins)){
      g.beginPath();g.arc(...v,k===key()?r*1.35:r,0,2*Math.PI);g.fillStyle=tone[k]||tone.grip;
      g.fill();g.strokeStyle='white';g.lineWidth=r*.28;g.stroke();
      g.beginPath();g.arc(...v,r*.22,0,2*Math.PI);g.fillStyle='white';g.fill();
    }
    const chosen=pins[key()];
    const short=item.file.length>29?item.file.slice(0,17)+'…'+item.file.slice(-9):item.file;
    $('fitPhotoText').title=item.file;
    show('fitPhotoText','F'+current+'　'+short+'　·　'+w+' × '+h+'　·　'+(chosen?chosen.map(Math.round).join(', '):'点击标记'+$('fitPoint').selectedOptions[0].text));
    const c=$('fitPreview');c.width=Math.min(W,1220);c.height=Math.max(1,Math.round(c.width*H/W));
    const q=c.getContext('2d'),factor=c.width/W;
    q.scale(factor,factor);
    const P=e.points;
    if(pins.belt){
      const track=[];track[e.f-first]={id:'local'};
      const s={items:{local:item},track,slots:pins['grip'+(e.hand||'')]?propList():[]};
      player.draw(q,s,e);
    }
    for(const y of [P.belt[1],Math.max(P.soleA?.[1]||0,P.soleB?.[1]||0)]){
      q.beginPath();q.moveTo(0,y);q.lineTo(W,y);q.lineWidth=2/factor;q.strokeStyle='#cf6947b3';q.stroke();
    }
    if($('fitGhost').checked){q.globalAlpha=.7;skeleton(q,P,true)}
  }
  function select(f){
    current=f;
    $('fitEditor').hidden=!entries.size;
    $('fitList').replaceChildren();
    for(const [num,item] of entries){
      const b=document.createElement('button');b.textContent='F'+num+' '+(item.pins.belt?'✓':'·');
      b.type='button';b.setAttribute('aria-pressed',String(num===f));b.onclick=()=>select(num);$('fitList').append(b);
    }
    if(!record())return;
    $('fitPoint').value='belt';
    $('fitScale').value=record().scale;$('fitX').value=record().offset[0];$('fitY').value=record().offset[1];
    draw();
  }
  $('fitPhoto').onclick=ev=>{
    const c=ev.currentTarget,box=c.getBoundingClientRect(),r=record(),[,,w,h]=r.rect;
    const z=Math.min(box.width/c.width,box.height/c.height);
    const x=(ev.clientX-box.left-(box.width-c.width*z)/2)/(c.width*z),y=(ev.clientY-box.top-(box.height-c.height*z)/2)/(c.height*z);
    if(x<0||x>=1||y<0||y>=1)return;
    const k=key();
    r.pins[k]=[Math.min(w-1,Math.round(x*w)),Math.min(h-1,Math.round(y*h))];
    if(k==='belt'){
      select(current);
      $('fitPoint').value=frame(current).points.grip?'grip':'soleA';
    }else if(k.startsWith('grip'))$('fitPoint').value='soleA';
    else if(k==='soleA')$('fitPoint').value='soleB';
    draw();say('已标 F'+current+' '+k+'。可从列表重选。');
  };
  for(const k of ['fitPoint','fitGhost','fitSlots'])$(k).onchange=draw;
  for(const k of ['fitScale','fitX','fitY'])$(k).oninput=()=>{
    const v=$(k).valueAsNumber;
    if(!Number.isFinite(v))return;
    if(k==='fitScale'){if(v<.001||v>20)return;record().scale=v}
    else if(Math.abs(v)<=1e5)record().offset[k==='fitX'?0:1]=v;
    draw();
  };
  call('fitErase',()=>{const k=key();delete record().pins[k];select(current);$('fitPoint').value=k.startsWith('grip')?'grip':k;draw()});
  call('fitNext',()=>{const list=[...entries.keys()];select(list[(list.indexOf(current)+1)%list.length])});
  call('fitRemove',()=>{
    const file=record().file;
    entries.delete(current);
    if(![...entries.values()].some(q=>q.file===file))files.delete(file.toLowerCase());
    select(entries.keys().next().value);say('已移除本格，原图仍保留。');
  });
  call('fitAuto',()=>{
    const {pins}=record(),P=frame(current).points;
    assert(pins.belt,'请先标腰。');
    const legs=['soleA','soleB'].filter(k=>P[k]&&pins[k]);
    assert(legs.length,'动作与图片需要至少一对同名脚底点。');
    const height=v=>Math.max(...legs.map(k=>v[k][1]))-v.belt[1],scale=height(P)/height(pins);
    assert(height(pins)>0&&scale>=.001&&scale<=20,'该姿势无法按脚底定高，请手调。');
    record().scale=+scale.toFixed(4);$('fitScale').value=record().scale;draw();say('已按腰到脚底的纵向距离缩放。');
  });
  call('fitAdd',async()=>{
    const frames=range(),file=$('fitFile').files[0];
    assert(file&&/^[^/:*?"<>|\\]+\.png$/i.test(file.name)&&file.size<=48*1024*1024,'请选择不超过 48 MiB 的 PNG。');
    const lower=file.name.toLowerCase();
    assert(!files.has(lower),'同名图片已使用。请为每张图片保留唯一文件名。');
    assert(entries.size+frames.length<=256&&!frames.some(f=>entries.has(f)),'已有重复帧号，或超过了 256 格。请先移除旧格。');
    const header=new DataView(await file.slice(0,32).arrayBuffer());
    assert(header.byteLength>=26&&header.getUint32(0)===0x89504e47&&header.getUint32(4)===0x0d0a1a0a&&
      header.getUint32(16)*header.getUint32(20)<=33554432,'需要有效 PNG，单图最多 3355 万像素。');
    const a=new Image(),url=URL.createObjectURL(file);a.src=url;
    try{await a.decode()}finally{URL.revokeObjectURL(url)}
    const cols=frames.length===1?1:2,rows=frames.length===4?2:1;
    assert(a.naturalWidth>=cols&&a.naturalHeight>=rows,'图片尺寸过小。');
    assert(!files.has(lower)&&!frames.some(f=>entries.has(f)),'请勿重复加入。');
    const image='user'+(++serial);
    files.set(lower,image);images[image]=a;
    for(const [i,at] of frames.entries()){
      const col=i%cols,row=Math.floor(i/cols);
      const x=j=>Math.round(a.naturalWidth*j/cols),y=j=>Math.round(a.naturalHeight*j/rows);
      const rect=[x(col),y(row),x(col+1)-x(col),y(row+1)-y(row)];
      entries.set(at,{at,image,file:file.name,rect,pins:{},align:'belt',offset:[0,0],scale:Math.min(20,+(H/rect[3]).toFixed(4))});
    }
    select(frames[0]);say('读入 '+frames.length+' 格。请逐格点击腰部，检查透明边缘与握持通道。');
  });
  call('fitExample',()=>{
    assert(!entries.size,'请先保存现有配置并移除已加入的格子。');
    for(const row of Object.values(sample.items)){
      const item=structuredClone(row);item.file='images/'+item.image+'.png';entries.set(item.at,item);
    }
    $('fitName').value=sample.name+' · 调整';
    select(entries.keys().next().value);say('已载入现有标注。下载后放在对应的 pack.json 同目录。');
  });
  function compile(){
    const items={},name=$('fitName').value.trim()||'新装草稿',slots=propList();
    for(const id of ['fitX','fitY','fitScale']){
      const n=$(id).valueAsNumber;
      assert(Number.isFinite(n)&&(id==='fitScale'?n>=.001&&n<=20:Math.abs(n)<=1e5),'请核对缩放和偏移。');
    }
    for(const [f,v] of entries){
      assert(v.pins.belt,'还没标 F'+f+' 的腰。');
      if(slots.some(s=>s.from==='grip'))assert(v.pins['grip'+(frame(f).hand||'')],'还没标 F'+f+' 的握点。也可以取消沿用挂件。');
      items['p'+f]=structuredClone(v);
    }
    for(const e of t.rows)assert([...entries.keys()].some(f=>frame(f).hand===e.hand),'缺少握持通道 '+(e.hand||'无')+' 对应的姿势，如 F'+e.f+'。');
    const track=match(t,items);
    const art=Object.fromEntries(Object.entries(items).map(([id,{image,...v}])=>[id,v]));
    const pack=slots.map(({image,...v})=>({...v,file:'images/'+image+(images[image].src.startsWith('data:image/webp')?'.webp':'.png')}));
    return {runtime:{name,items,track,raw:structuredClone(track),slots,temporary:true},spec:{name,poses:art,...(pack.length?{slots:pack}:{})}};
  }
  call('fitPlay',()=>{
    pause();preview(compile().runtime);
    say('已载入右侧草稿。修改坐标后再按一次试播。');
    $('panes').scrollIntoView({block:'center'});
  });
  call('fitSave',()=>{
    const {spec}=compile();
    save('outfit.json',spec);
    const relative=!!spec.slots||Object.values(spec.poses).some(v=>v.file.startsWith('images/'));
    say(note+(relative?' 此配置还会读取原批次的 images 目录，请与 pack.json 同目录存放。':'')+' 通过 skins 加入下一次制作。');
  });
}
