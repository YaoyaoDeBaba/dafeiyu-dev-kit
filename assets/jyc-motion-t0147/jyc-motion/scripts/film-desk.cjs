'use strict';
// Bind the portable A3 player without updating the original template, actor engine or existing skin commands.
const C=require('./core.cjs'),V=require('./viewer.cjs');
const {assert,fs,p,json,read,write}=C;
const art=f=>read(p.join(__dirname,'../assets',f));
const url=f=>'data:image/'+({'.png':'png','.jpg':'jpeg','.webp':'webp'})[p.extname(f)]+';base64,'+fs.readFileSync(f).toString('base64');
function replace(str,a,b){assert(str.includes(a),'A3 interface changed: '+a.slice(0,40));return str.replace(a,()=>b)}
function normalize(m){
 if(m.schema==='jyc/2')return m;
 const [l,t,r,b]=m.bounds;assert(l===-128&&t===-158);
 m.schema='jyc/2';m.sourceRect=[-l,-t,1112,834];m.width=r-l;m.height=b-t;m.bounds=[0,0,r-l,b-t];m.source='HappyWan 8FAA61B5';
 const shift=point=>{point[0]-=l;point[1]-=t};
 for(const v of Object.values(m.views)){
   Object.values(v.points).forEach(shift);for(const q of v.pieces)for(const row of q.rects){row[4]-=l;row[5]-=t}
 }
 for(const row of m.timeline)shift(row.local.root);
 return m
}
function runtime(){
 let s=V.engine('png');
 s=replace(s,'function actorEngine(model,urls) {','function actorEngine(model,urls,gear=model.equipment.textures||{}) {\n const armory=equipmentRig(model,gear);');
 const begin=s.indexOf('for(const q of z.layers){\n      if(options.hidden');
 const end=s.indexOf('if(options.bones){',begin);
 assert(begin>0&&end>begin,'A3 draw loop changed');
 s=s.slice(0,begin)+`const it=armory.at(z,options),grip=z.layers.find(q=>q.id==='knuckles');
   if(!grip||!z.view.grasp)throw Error('Missing R3b contact surfaces');
   const openGrip=options.hidden?.has('knuckles')||options.replace?.knuckles;
   function actorPart(q){
     if(options.hidden?.has(q.id))return;
     const override=options.replace?.[q.id];
     if(override)override(g,q,z,drawPart);
     else if(q===grip&&it.id!=='bare')armory.fingers(g,image,z,it,q,'pad');
     else drawPart(g,image,q)
   }
   // Body pixels are disjoint. This preserves colour and alpha even at the
   // fur edge. The near fragments keep their own animated bone transforms.
   for(const q of z.layers)if(!q.shield)actorPart(q);
   armory.paint(g,it,'rear');
   for(const q of z.layers)if(q.shield)actorPart(q);
   if(it.fx?.underGrip)armory.paint(g,it,'fx');
   armory.paint(g,it,'front');
   if(!openGrip)armory.fingers(g,image,z,it,grip,'fingers');
   if(!it.fx?.underGrip)armory.paint(g,it,'fx');
   if(options.bones)armory.axes(g,it);
   `+s.slice(end);
 s=replace(s,'return {pose,page,draw,geometry,drawPart,map};','return {pose,page,draw,geometry,drawPart,map,armory};');
 s=replace(s,'if(memo.size>7)','if(memo.size>12)');
 return art('armament.js')+'\n'+s;
}
const control=`   const gear=engine.armory,labels={sword:'原剑',halberd:'方天画戟',bare:'徒手'};
   let offset=0;
   function redrawGrip(v){
     const degrees=Number(v);if(!Number.isFinite(degrees)||Math.abs(degrees)>15)throw Error('Angle must be in ±15°');
     offset=degrees;$('angle').value=String(offset);$('degrees').textContent=(offset>0?'+':'')+offset+'°';
   }
   function posed(f){
     if(!bones||gear.weapon==='bare'){if(offset)redrawGrip(0);return engine.pose(f)}
     return engine.pose(f,{['palm'+model.timeline[f].hand]:offset})
   }
   async function testGrip(value){
     if(!bones||gear.weapon==='bare')return;
     play(false);redrawGrip(value);await show(desired)
   }
   $('angle').oninput=e=>testGrip(e.target.value).catch(fault);
   $('angle').onkeydown=e=>e.stopPropagation();
   $('resetAngle').onclick=()=>testGrip(0).catch(fault);
   function updateKit(f){
     $('adjust').hidden=!bones||gear.weapon==='bare';
     for(const btn of document.querySelectorAll('[data-item]'))btn.setAttribute('aria-pressed',String(gear.weapon===btn.dataset.item));
     $('trails').disabled=gear.weapon==='bare';$('trails').setAttribute('aria-pressed',String(gear.weapon!=='bare'&&gear.light));
     const {hand,hit}=model.timeline[f];$('state').textContent=(hand==='B'?'左手':'右手')+(hit?' · 第 '+hit+' 击':' · '+labels[gear.weapon]);
     $('state').dataset.hit=!!hit;
     document.querySelector('#right .caption').textContent=labels[gear.weapon];
   }
   async function equip(name){gear.choose(name);await show(desired)}
   for(const btn of document.querySelectorAll('[data-item]'))btn.onclick=()=>equip(btn.dataset.item).catch(fault);
   $('trails').onclick=()=>{gear.light=!gear.light;show(desired).catch(fault)};
   document.addEventListener('keydown',e=>{
     if(e.metaKey||e.ctrlKey||e.altKey||e.target.tagName==='SELECT')return;
     const k={'1':'halberd','2':'sword','3':'bare'}[e.key];
     if(k){e.preventDefault();equip(k).catch(fault)}
     if(e.key.toLowerCase()==='l')$('trails').click()
   });
   await gear.ready;
`;
const slider='<div id="adjust" hidden><label for="angle">握点试转</label><input id="angle" type="range" min="-15" max="15" step="1" value="0"><output id="degrees" for="angle">0°</output><button id="resetAngle">复位</button></div>';
const tools='<div id="armory" role="group" aria-label="切换装备"><button data-item="halberd" title="方天画戟（1）" aria-pressed="true">方天画戟</button><button data-item="sword" title="原剑（2）" aria-pressed="false">原剑</button><button data-item="bare" title="徒手（3）" aria-pressed="false">徒手</button><output id="state"></output><button id="trails" title="开关刀光（L）" aria-pressed="true">刀光</button></div>';
function review(m){
 const show=[[0,'起势'],[10,'换手'],[24,'一击'],[46,'二击'],[58,'反扫'],[70,'横扫'],[82,'收势']];
 const detail=[[10,'换手握点',[300,230,415,311]],[13,'横戟过脸',[308,91,497,373]],[21,'转身举戟',[244,92,504,378]],[22,'转身下劈',[359,99,541,406]],[45,'戟缨遮眼',[404,120,457,343]],[58,'反手握点',[156,324,458,344]],[65,'戟杆与胸甲',[231,276,624,468]],[64,'拇指握点',[257,418,176,132]],[68,'转身收杆',[310,299,488,366]],[69,'杆身到前层',[259,222,786,590]],[70,'横扫手甲',[480,315,469,352]],[81,'交接前一帧',[470,345,256,192]],[82,'换回左手',[448,309,420,315]],[0,'发丝边缘',[101,264,337,253]],[24,'裙甲边缘',[373,540,400,300]]].map(([f,name,[x,y,w,h]])=>[f,name,[x+128,y+158,w,h]]);
 return V.config(m,0,{character:'姜月初',show,detail})
}
function desk(dir,src,out=dir){
 const rig=p.join(dir,'rig'),file=p.join(rig,'dragonfilm.json'),m=normalize(json(file));
 const images={},originals={},textures={};
 for(const [i,v]of Object.entries(m.views)){
   images[i]=url(p.join(rig,v.file));
   originals[i]=url(p.join(src,'input/ref/F'+i.padStart(2,'0')+'.jpg'))
 }
 for(const [name,f] of Object.entries(m.equipment.files))textures[name]=url(p.join(rig,f));
 const engine=runtime();const cfg=review(m);
 let html=V.render({model:{...m,equipment:{...m.equipment,textures}},images,originals,start:0,desk:cfg});
 html=replace(html,V.engine('png'),engine);
 html=replace(html,'</style>',art('armament.css')+'\n</style>');
 html=replace(html,'<div class="controls">','<div class="controls">'+tools);
 html=replace(html,'if(orig)ref.drawImage(orig,l,t,w,h,0,0,w,h);',`if(orig){ref.clearRect(0,0,w,h);ref.drawImage(orig,...model.sourceRect)}updateKit(f);`);
 html=replace(html,'<span class="mark" id="mark"></span>','<span class="mark" id="mark"></span>'+slider);
 // Keep wall time for normal playback but never jump past a drawing on a busy tab.
 // Explicit seeks still select their exact frame. On a prolonged stall, slow down the
 // local review instead of replaying a long backlog, a hit or a handoff out of order.
 html=replace(html,'let busy=false;', 'let busy=false,credit=0,paintAt=-Infinity;');
 html=replace(html,"clock=mode==='seam'?seamFrames.indexOf(f):f;await show(f)","credit=0;paintAt=-Infinity;clock=mode==='seam'?seamFrames.indexOf(f):f;await show(f)");
 html=replace(html,`clock=(clock+Math.max(0,now-last)*speed*fps/1000)%span();
        if(!busy&&toFrame(clock)!==frame){busy=true;show(toFrame(clock)).catch(fault).finally(()=>busy=false)}`,
 `credit=Math.min(7,credit+Math.max(0,now-last)*speed*fps/1000);
        if(!busy&&credit>=1&&now-paintAt>=Math.min(18,500/(speed*fps))){
          busy=true;credit-=1;clock=(clock+1)%span();paintAt=now;
          show(toFrame(clock)).catch(fault).finally(()=>busy=false)
        }`);
 html=replace(html,'function tick(now){','function tick(){const now=performance.now();');
 html=replace(html,"await show(0);$('loadnote').hidden=true;ready=true;play(true);requestAnimationFrame(tick);", `await show(0);
   await Promise.all(Array.from({length:9},(_,f)=>engine.page(model.timeline[f].key)));
   if(document.fonts)await document.fonts.ready;
   const untouched=serial;
   $('loadnote').hidden=true;
   if(!document.hidden)await new Promise(resolve=>{
      let t=performance.now(),smooth=0,done=false;
      const finish=()=>{if(!done){done=true;clearTimeout(cap);resolve()}};
      const cap=setTimeout(finish,520);
      function settle(){
        if(done)return;
        const u=performance.now();
        smooth=(u-t<27)?smooth+1:0;t=u;
        if(document.hidden||smooth>=5)finish();else requestAnimationFrame(settle)
      }
      requestAnimationFrame(settle)
   });
   ready=true;if(untouched===serial&&!playing)play(true);requestAnimationFrame(tick);`);
 html=replace(html,'f=desired=wrap(Math.floor(i),n),z=engine.pose(f);','f=desired=wrap(Math.floor(i),n),z=posed(f);');
 html=replace(html,'window.motion={model,engine,',control+'   window.motion={model,engine,equip,testGrip,get gripAngle(){return offset},');
 html=replace(html,'for(let j=1;j<3;j++){','for(let j=1;j<5;j++){');
 html=replace(html,'if(refs.size>6)','if(refs.size>9)');
 if(out===dir){
    write(file,m,true);write(p.join(rig,'player.js'),engine);
 }
 write(p.join(out,'index.html'),html);
 write(p.join(out,'desk.json'),cfg);
 console.log('A3 offline desk',C.record(p.join(out,'index.html'),out).sha8,Buffer.byteLength(html));
}
module.exports={normalize,desk,runtime};
if(require.main===module)desk(...process.argv.slice(2).map(a=>C.guard(C.root,p.resolve(a))));
