'use strict';
// Reuse A3's review UI and marker validation. Only the two drawing calls and data
// source differ. Refuse to patch an unknown source rather than silently misbind.
const C=require('./core.cjs'),V=require('./viewer.cjs');
const {assert,p,read,fs,json,guard}=C;
const asset=n=>read(p.join(__dirname,'../assets',n));
const sub=(s,a,b)=>{assert.equal(s.split(a).length,2,'A3 adapter mismatch: '+a.slice(0,50));return s.replace(a,()=>b)};
const between=(s,start,end,block)=>{const i=s.indexOf(start),j=s.indexOf(end,i);assert(i>=0&&j>i,'A3 adapter mismatch: '+start);return s.slice(0,i)+block+s.slice(j)};
const file=(dir,name)=>guard(dir,p.resolve(dir,name));
const data=(dir,n)=>'data:image/'+(n.endsWith('.webp')?'webp':'png')+';base64,'+fs.readFileSync(file(dir,n)).toString('base64');
const labels={
  show:[[0,'起势 · 左手持剑'],[10,'换右手'],[24,'一击 · 纵斩'],[46,'二击 · 劈斩'],[58,'三击 · 反扫'],[70,'四击 · 低扫'],[82,'换回左手']],
  detail:[[0,'金角与龙瞳',[463,98,390,407]],[10,'换手与剑柄',[386,314,289,256]],[22,'肩甲与下颌',[486,359,288,226]],[46,'护腕与握点',[551,456,320,244]],[58,'腰扣与剑刃',[330,483,490,288]],[64,'裙甲与流苏',[317,541,431,300]],[70,'低扫与双足',[345,586,535,335]],[81,'闭眼与收势',[396,180,400,374]],[82,'换回左手',[514,411,380,265]],[95,'长发与大氅',[83,141,535,703]]]
};
function controller(){
 let s=asset('controls.js');
 s=sub(s,"const {model,originals,images,start,desk}=JSON.parse($('bundle').textContent);","const bundle=JSON.parse($('bundle').textContent),{model,start,desk}=bundle;");
 s=sub(s,'engine=actorEngine(model,images);','engine=wardrobeEngine(bundle);');
 s=sub(s,"$('back').replaceWith(paper);ratio=value", "$('back').replaceWith(paper);const other=paper.cloneNode();other.id='paperRef';other.getContext('2d').drawImage(paper,0,0);$('paperRef').replaceWith(other);ratio=value");
 s=between(s,'const refs=new Map();','meter.innerHTML=',"async function reference(i){const z=engine.pose(i);return engine.page(z.key)}\n   ");
 s=between(s,'function shadow(ctx,z){','const wrap=',"const shadow=engine.shadow;\n   ");
 s=sub(s,'if(orig)ref.drawImage(orig,l,t,w,h,0,0,w,h);', "if(orig){ref.clearRect(0,0,w,h);if(!clear)shadow(ref,z,false);engine.draw(ref,orig,z,{skin:false,bones})}");
 s=sub(s,"$('right').classList.toggle('clean',v)", "$('right').classList.toggle('clean',v);$('left').classList.toggle('clean',v)");
 s=sub(s,"toggle('compare',v=>",`$('switch').hidden=!model.skin;$('fx').hidden=!model.skin;
   toggle('switch',v=>{engine.state.use=v;$('skinLabel').textContent=v?'龙铠':'默认'});
   toggle('fx',v=>engine.state.fx=v);
   toggle('arc',v=>engine.state.originalArc=v);
   toggle('compare',v=>`);
 s=sub(s,"c:'compare',b:'bone',t:'alpha'","c:'compare',b:'bone',t:'alpha',l:'arc',v:'switch',g:'fx'");
 s=sub(s,'engine.page(model.timeline[k].key)','engine.page(model.timeline[k].key+(model.first||0))');
 return s.replaceAll('原片','动作');
}
function layout(){
 let s=asset('viewer.html');
 s=sub(s,'<canvas id="reference"','<canvas id="paperRef"></canvas><canvas id="reference"');
 s=sub(s,'<span class="caption">骨骼动画</span>','<span class="caption" id="skinLabel">__LABEL__</span>');
 s=sub(s,'<button id="compare"', '<button id="switch" aria-pressed="true" title="切换龙铠与默认装（V）">龙铠</button><button id="compare"');
 s=sub(s,'<button id="bone"', '<button id="fx" aria-pressed="true" title="甲纹流光与角光（G）">流光</button><button id="arc" aria-pressed="false" title="原焰迹与 R6 刀光切换（L）">原焰</button><button id="bone"');
 s=sub(s,'</style>','#paperRef{object-fit:fill}#reference{z-index:1}.clean #paperRef{display:none}#left{background:#f5f1e8}#left.clean{background-color:#e3e7e2;background-image:conic-gradient(#cbd2cd 25%,transparent 0 50%,#cbd2cd 0 75%,transparent 0);background-size:26px 26px}.tools{flex-wrap:wrap}.tools button{padding-inline:8px}.tools button[hidden]{display:none}@media(max-width:1080px){.tools svg{display:none}.tools button{padding-inline:4px;white-space:nowrap;font-size:12px}}@media(max-width:520px){.tools button{padding-inline:2px;font-size:11px}}@media(orientation:landscape)and (max-height:520px){.tools button{flex:1 1 27%;min-height:25px}.brand .title{gap:6px}.brand h1{font-size:18px;white-space:nowrap;letter-spacing:0}.title .subtitle{white-space:nowrap;font-size:11px}.brand{gap:4px}}@media(max-width:366px)and (orientation:portrait){.brand .title{gap:8px}.brand h1{font-size:22px;letter-spacing:.01em;white-space:nowrap}.title .subtitle{white-space:nowrap;font-size:12px}}'+'</style>');
 return s.replaceAll('原片','默认').replaceAll('默认对照','对照');
}
function compile(dir,options={}){
 const rig=json(file(dir,'jyc-attack.json')),source=json(file(dir,'attack-source.json')),skinFile=file(dir,'skin.json');
 const skin=fs.existsSync(skinFile)?json(skinFile):null;
 const [w,h]=rig.display;
 const model={schema:'jyc/wardrobe-1',id:'attack',title:'持剑四连击',subtitle:'姜月初  ·  '+(skin?'龙铠与默认装':'默认装')+'  /  原动作 F00–95',rig,source,skin,frames:rig.frames,fps:rig.fps,width:w,height:h,bounds:[0,0,w,h],keys:rig.keys,timeline:rig.production.map(x=>({key:x.pose})),events:[10,24,46,58,70,82]};
 const keyed=skin?.schema==='jyc/key-pose-1';
 let first=0,chosen=labels;
 if(keyed){
   const [a,b]=skin.range;
   if(a!==0||b!==95){
     first=a;model.first=a;model.frames=b-a+1;
     model.keys=rig.keys.filter(f=>f>=a&&f<=b).map(f=>f-a);
     model.timeline=rig.production.slice(a,b+1).map(x=>({key:x.pose-a}));
     model.events=model.events.filter(f=>f>=a&&f<=b).map(f=>f-a);
     model.title='第一刀试做';model.subtitle='姜月初 · 关键帧拆件 / F'+a+'–'+b;
     chosen={show:[[0,'举剑'],[6,'转腰'],[7,'过肩'],[8,'出剑'],[10,'击中'],[12,'顺势']],
       detail:[[0,'起手握点',[300,240,361,340]],[6,'转身与龙角',[380,80,512,460]],[7,'肩肘衔接',[388,268,403,348]],[8,'出剑',[520,407,470,350]],[10,'脚底与护膝',[237,619,620,290]]]};
   }else if(skin.review)chosen=skin.review;
 }
 const local=Object.fromEntries(model.keys.map(k=>[k,rig.views[k+first]]));
 const desk=V.config({...model,schema:'jyc/2',views:local},first,{...chosen,character:skin?'姜月初 · 龙铠':'姜月初'});
 const imageMap=m=>Object.fromEntries(Object.entries(m?.views||{}).map(([k,v])=>[k,data(dir,v.file)]));
 const light=Object.fromEntries([...new Set(Object.values(source.attachments).map(x=>x.path))].map(k=>[k,data(dir,'light/'+k+'.png')]));
 const bundle={model,start:first,desk,light,images:imageMap(first?{views:Object.fromEntries(model.keys.map(f=>[f+first,rig.views[f+first]]))}:rig),plates:imageMap(skin)};
 const scripts=['run-decode.js','restore.js','wardrobe/attack.js','wardrobe/overlay.js',...(skin?['wardrobe/rig-skin.js']:[]),...(keyed?['wardrobe/key-rig.js']:[]),'wardrobe/engine.js'];
 // Decode lossless PNG and WebP key-pose plates by the same straight RGBA
 // pathway. The unmodified attack atlas and its lights keep their own decoder.
 const sourceCode=n=>{
   if(n!=='run-decode.js'||!keyed)return asset(n);
   let body=sub(asset(n),"!url.startsWith('data:image/webp;base64,')","!['data:image/png;base64','data:image/webp;base64'].includes(url.slice(0,url.indexOf(',')))");
   return sub(body,"type:'image/webp'","type:url.slice(5,url.indexOf(';'))");
 };
 const fields={CHARACTER:desk.character,TITLE:model.title,SUBTITLE:model.subtitle,LABEL:skin?'龙铠':'默认',RANGE:'24 fps  /  '+(keyed?Object.keys(skin.views).length+' 套拆件':model.keys.length+' 姿势'),W:w,H:h,DURATION:+(model.frames/24).toFixed(2),FPS:24,END:model.frames-1,
   ENGINE:scripts.map(sourceCode).join('\n;\n'),STAGE:asset('paper.js'),CONTROLLER:controller(),DATA:JSON.stringify(bundle).replaceAll('<','\\u003c')};
 if(options.dataOnly)return {bundle,engine:fields.ENGINE};
 return {html:layout().replace(/__([A-Z]+)__/g,(_,k)=>{assert(Object.hasOwn(fields,k),k);return fields[k]}),desk,engine:fields.ENGINE};
}
module.exports={compile,labels};
