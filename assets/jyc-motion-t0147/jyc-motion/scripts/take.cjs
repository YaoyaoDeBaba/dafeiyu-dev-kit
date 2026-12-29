'use strict';
const {fs,p,assert,id,full,guard,fresh,write,read,json,sha}=require('./core.cjs');
const {fromRig,design,compile,validate}=require('./take-core.cjs');
const {outfit,match}=require('./take-bind.cjs');
const asset=name=>read(p.join(__dirname,'../assets',name));
const encode=v=>JSON.stringify(v).replaceAll('<','\\u003c');
const table=x=>x.map(n=>Math.round(n)).join(',');
const title=f=>'F'+String(f).padStart(3,'0');
function guide(t,e){
  const [w,h]=t.size,P=e.points;
  const lines=[];
  for(const s of ['A','B']){
    lines.push(['belt','hip'+s,'knee'+s,'ankle'+s,'sole'+s],['neck','shoulder'+s,'elbow'+s,'wrist'+s,'palm'+s]);
  }
  lines.push(['belt','neck','chin','eye'],['pommel','grip','hilt','tip']);
  const marks=lines.map((chain,i)=>{
    const pts=chain.map(k=>P[k]).filter(Boolean),color=['#15847a','#15847a','#326196','#326196','#28313d','#c24928'][i];
    return '<g stroke="'+color+'"><polyline points="'+pts.map(table).join(' ')+'" fill="none" stroke-width="7"/>'+
      pts.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="8" fill="white" stroke-width="4"/>').join('')+'</g>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'"><rect width="100%" height="100%" fill="#f6f5ef"/>'+marks+'</svg>';
}
function briefing(t){
  return t.sheet.map(({f,ticks})=>{
    const e=t.rows[f-t.rows[0].f],P=e.points;
    const distance=k=>P[k]?table(P[k]):'未标';
    const prompt=['沿用角色原画和三视图的脸、头身比与服装细节。以附图关节和轮廓为姿势参考，统一画幅 '+t.size.join(' × ')+'，左上角为原点。',
      e.label||'',e.hand?'握持通道 '+e.hand+'，拳心 '+distance('grip')+'，剑尖方向参考 '+distance('tip')+'。':'',
      '脚底 A '+distance('soleA')+'，B '+distance('soleB')+'。'+(e.contact?'接地标记 '+e.contact+'。':''),
      e.hits.length?'保持打击瞬间的发力姿势。':'','绘制单人完整透明立绘，发梢与足底留白，不带文字、光效和地影。若武器单独装配，保留闭拳并留出握柄位置。'].join('');
    return {f,ticks,guide:'guides/'+title(f)+'.svg',prompt,points:P,dependencies:['角色原画与三视图','本帧姿势图',...(f===t.rows[0].f?[]:['已确认的首张姿势图'])]};
  });
}
function reference(dir,t){
  const rig=fromRig(json(p.join(dir,'jyc-attack.json')));
  assert(t.fps===rig.fps&&t.size.join()===rig.size.join(),'reference stage mismatch');
  for(const e of t.rows){
    const a=rig.rows[e.f];
    assert(a&&a.f===e.f&&a.hand===e.hand&&JSON.stringify(a.hits)===JSON.stringify(e.hits)&&
      Object.keys(a.points).every(k=>e.points[k]&&Math.hypot(...a.points[k].map((x,i)=>x-e.points[k][i]))<.01),'reference differs at F'+e.f);
  }
  const skin=json(p.join(dir,'skin.json'));
  assert(skin.schema==='jyc/key-pose-1'&&skin.range[0]===0&&skin.range[1]===rig.rows.at(-1).f,'expected complete T0153 key-pose reference');
  const result=require('./skin-desk.cjs').compile(dir,{dataOnly:true});
  for (const group of ['images','light','plates'])for(const url of Object.values(result.bundle[group])){
    assert(/^data:image\/(png;base64,iVBORw0KGgo|webp;base64,UklGR)/.test(url),'invalid reference atlas');
  }
  return result;
}
function preview(file){
  const rig=json(file),run=rig.format==='jyc-motion/B2',dir=p.dirname(file);
  assert(run||rig.schema==='jyc/2','previewRig supports jyc/2 or B2');
  const images={};
  for(const [id,v] of Object.entries(rig.views)){
    assert(!v.predict&&/^atlas\/[\w-]+\.(png|webp)$/i.test(v.file),'restore atlas before preview');
    const bytes=fs.readFileSync(guard(dir,p.resolve(dir,v.file)));
    images[id]='data:image/'+(v.file.endsWith('.png')?'png':'webp')+';base64,'+bytes.toString('base64');
  }
  // Only use the bundled runtime, never execute a script next to user inputs.
  const engine=run?read(p.resolve(__dirname,'../../examples/run/original/rig/player.js')):asset('player.js');
  return {engine,bundle:{rig,images,run}};
}
function assemble(file,job){
  const location=f=>p.resolve(p.dirname(file),f);
  assert([job.take,job.rig,job.design].filter(Boolean).length===1,'choose take, rig or design');
  let t;
  if(job.take){
    assert(!job.range&&!job.budget&&!job.keys&&!job.locks,'edit the imported sheet or recompile its rig');
    t=validate(json(location(job.take)));
  }else{
    const src=job.design?design(job.design):fromRig(json(location(job.rig)));
    src.sha256=sha(job.design?file:location(job.rig));
    t=compile(src,job);
  }
  const fixes=(job.corrections||[]).map(path=>json(location(path)));
  const assets={},skins=(job.skins||[]).map(path=>outfit(location(path),t,assets,fixes));
  assert(fixes.every(x=>skins.some(s=>s.sha256===x.skinSHA256)),'correction file does not match any outfit');
  assert(!skins.some(s=>s.borrowSword)||job.referenceRig,'borrowSword requires an explicit T0153 reference rig');
  const ref=job.referenceRig?reference(location(job.referenceRig),t):null;
  const embedded={...assets};
  // Native reference plates and the re-bound atlas often share all artwork.
  if(ref)for(const s of skins)for(const [id,v] of Object.entries(s.parts?.views??{})){
    if(embedded[v.image]===ref.bundle.plates[id])embedded[v.image]='plate:'+id;
  }
  assert(!job.previewRig||job.rig&&!ref,'previewRig requires a direct B2 or jyc/2 rig input');
  const sample=job.previewRig?preview(location(job.rig)):null;
  // Comparisons are optional and confined to the desk. They never enter
  // motion extraction, generated pose cards, matching or the runtime pack.
  const clips=job.comparisons??[];
  assert(Array.isArray(clips)&&clips.length<=4,'at most four comparison clips');
  const comparisons=clips.map(({file,name,firstFrame=t.rows[0].f,fps=t.fps})=>{
    const path=location(file);
    assert(/\.mp4$/i.test(file)&&fs.statSync(path).size<=32*1024*1024,'comparison expects a local MP4 up to 32 MiB');
    assert(Number.isInteger(firstFrame)&&firstFrame>=0&&Number.isFinite(fps)&&fps>0&&fps<=240,'invalid comparison timebase');
    const bytes=fs.readFileSync(path);
    assert(bytes.toString('ascii',4,8)==='ftyp','invalid comparison MP4');
    return {name:String(name||p.basename(path)),firstFrame,fps,src:'data:video/mp4;base64,'+bytes.toString('base64')};
  });
  const payload={take:t,skins,assets:embedded,comparisons,reference:ref?.bundle,preview:sample?.bundle,focus:job.focus||null};
  if(job.focus){
    const keys=new Set(t.sheet.map(s=>s.f));keys.add(t.rows.at(-1).f+1);
    assert(job.focus.length===2&&job.focus.every(f=>Number.isInteger(f)&&t.rows[f-t.rows[0].f])&&job.focus[0]<=job.focus[1]&&keys.has(job.focus[0])&&keys.has(job.focus[1]+1),'focus must start and end at exposure boundaries');
  }
  return {payload,engine:ref?.engine||sample?.engine||'',assets};
}

// A comparison stage is rebuilt from the declared sources, never by evaluating
// a supplied desk or player. Only the two selected looks travel with it.
function playlist(file,job,tag){
  assert(Array.isArray(job.playlist)&&job.playlist.length>=1&&job.playlist.length<=9,'choose 1–9 actions');
  assert(!job.rig&&!job.take&&!job.design,'playlist expects separate action jobs');
  const functions=[],items=[],summary=[];
  let bytes=0;
  for(const [i,entry] of job.playlist.entries()){
    const path=p.resolve(p.dirname(file),entry.job),src=json(path);
    const {payload,engine}=assemble(path,{...src,comparisons:[]});
    const {take:t,skins,reference,preview}=payload;
    const {skin=0,baseline=null,loop=true,camera=[t.size[0]*.5,t.size[1]*.9,t.size[1]*.75]}=entry;
    assert(typeof loop==='boolean'&&(i||loop),'first action must loop');
    assert(Array.isArray(camera)&&camera.length===3&&camera.every(Number.isFinite)&&camera[2]>0,'camera expects [axisX,groundY,height]');
    assert(Number.isInteger(skin)&&skins[skin]&&(baseline===null?reference||preview:Number.isInteger(baseline)&&skins[baseline]),'playlist requires two looks');
    const pair=[baseline===null?null:skins[baseline],skins[skin]];
    const used={};
    const keep=(key)=>{used[key]=payload.assets[key]};
    for(const s of pair)if(s){
      for(const slot of s.slots)if(!s.borrowSword||!slot.fallback)keep(slot.image);
      for(const v of Object.values(s.items)){
        if(!s.parts)keep(v.image);
        for(const patch of v.overlays??[])keep(patch.image);
      }
      for(const v of Object.values(s.parts?.views??{}))keep(v.image);
    }
    const label=String(entry.label||t.name);
    const data=encode({label,loop,camera,take:t,pair,assets:used,reference,preview});
    bytes+=Buffer.byteLength(data);
    assert(bytes<=320*1024*1024,'split large playlists into smaller groups');
    items.push(data);
    const boot=reference?'wardrobeEngine(data.reference)':preview?(preview.run?'load(data.preview.rig,data.preview.images)':'actorEngine(data.preview.rig,data.preview.images)'):'null';
    functions.push('async function(data){\n'+engine+'\n;return '+boot+';\n}');
    summary.push({label,loop,camera,frames:t.rows.length,ticks:t.sheet.reduce((n,r)=>n+r.ticks,0),fps:t.fps,sourceSHA256:t.sourceSHA256});
  }
  const fields={NAME:encode(String(job.name||'动作连播')),BASE:encode(String(job.baseName||'默认装')),ALT:encode(String(job.skinName||'换装')),
    CLIPS:'['+items.join(',')+']',FACTORIES:'['+functions.join(',\n')+']',
    PLAY:asset('wardrobe/key-rig.js')+'\n;\n'+asset('take-player.js')+'\n;\n'+asset('take-stage.js')};
  const html=asset('take-stage.html').replace(/__(NAME|BASE|ALT|CLIPS|FACTORIES|PLAY)__/g,(_,k)=>fields[k]);
  const out=fresh(full('work/takes/'+id(tag)));
  const result={out,html:p.join(out,'index.html'),schema:'dafeiyu/stage-1',actions:summary};
  write(result.html,html);write(p.join(out,'summary.json'),result);
  return result;
}

function make(jobFile,tag){
  const file=p.resolve(jobFile),job=json(file);
  if(Object.hasOwn(job,'playlist'))return playlist(file,job,tag);
  const {payload,engine,assets}=assemble(file,job),{take:t,skins}=payload;
  const runtime=asset('take-player.js');
  const player=(skins.some(s=>s.parts)?asset('wardrobe/key-rig.js')+'\n':'')+runtime;
  const desk=['take-match.cjs','take-fitter.js','take-desk.js'].map(asset).join('\n;\n');
  const html=asset('take-view.html').replace(/__(PLAYER|REFERENCE|PAYLOAD|DESK)__/g,(_,k)=>k==='PLAYER'?(payload.reference?runtime:player):k==='REFERENCE'?engine:k==='DESK'?desk:encode(payload));
  const out=fresh(full('work/takes/'+id(tag))),put=(name,body)=>write(guard(out,p.resolve(out,name)),body);
  put('take.json',t);put('index.html',html);
  const cards=briefing(t);
  const repairs=skins.map(s=>match.repairs(t,s));
  const reserved=new Set(cards.map(x=>x.f));
  for(const group of repairs)for(const card of group.cards){
    const brief=briefing({...t,sheet:[{f:card.at,ticks:1}]})[0];
    card.guide=brief.guide;card.prompt=brief.prompt;
    if(!reserved.has(card.at)){
      put(card.guide,guide(t,t.rows[card.at-t.rows[0].f]));
      reserved.add(card.at);
    }
  }
  put('repairs.json',{schema:'dafeiyu/repairs-1',sourceSHA256:t.sourceSHA256,outfits:repairs});
  put('briefs.json',cards);
  for(const {f,guide:path} of cards)put(path,guide(t,t.rows[f-t.rows[0].f]));
  put('outfit.example.json',{name:'待绘制服装',poses:Object.fromEntries(cards.map(({f})=>[title(f),{at:f,file:'paint/'+title(f)+'.png',align:'canvas'}]))});
  put('bindings.json',skins);
  // Distributable pack is independent of the optional T0153 viewer and of the
  // larger source project. A borrowed weapon cannot travel with this pack.
  put('take-player.js',player);
  const pack={take:t,skins:skins.map(s=>({...s,borrowSword:false,externalSword:s.borrowSword&&!s.slots.some(v=>v.from==='grip')})),images:{}};
  for(const [key,url] of Object.entries(assets)){
    const name='images/'+key+'.'+(url.startsWith('data:image/png;')?'png':'webp');
    put(name,Buffer.from(url.slice(url.indexOf(',')+1),'base64'));pack.images[key]=name;
  }
  put('pack.json',pack);
  const result={out,html:p.join(out,'index.html'),schema:t.schema,frames:t.rows.length,drawings:t.sheet.length,
    hits:t.rows.filter(e=>e.hits?.length).map(e=>e.f),art:Object.keys(assets).length,
    review:pack.skins.map((s,j)=>({name:s.name,needsWeapon:s.externalSword,check:s.track.flatMap((x,i)=>x.errorPx>t.size[1]*.05?[t.rows[i].f]:[]),
      tryExisting:repairs[j].reuse.map(r=>r.f),tryDrawing:repairs[j].cards.map(r=>r.at)}))};
  put('summary.json',result);
  return result;
}
function main(job,tag,...more){
  if(!job||job==='help')return console.log('take <job.json> <fresh-tag> | rig / design / take + optional skins[]. See references/take.md');
  assert(!more.length&&tag,'take <job.json> <fresh-tag>');
  console.log(JSON.stringify(make(job,tag)));
}
module.exports={main,make,briefing};
