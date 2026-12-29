'use strict';
// Each library entry names ONE reference pose in the default take. No target
// movie is read. Solve the ordered assignment with a cost for changing poses.
const {assert,p,fs,guard,json,sha}=require('./core.cjs');
const {point}=require('./take-core.cjs');
const delta=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const length=a=>Math.hypot(...a);
const digest=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
const numeric=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;

const match=require('../assets/take-match.cjs').createTakeMatcher(assert);
function raster(root,name,assets,rect){
  assert(typeof name==='string'&&/\.(png|webp)$/i.test(name),'PNG/WebP required');
  const file=guard(root,p.resolve(root,name));
  assert(fs.statSync(file).size<=48*1024*1024,'image too large');
  const bytes=fs.readFileSync(file),key=digest(bytes);
  const png=bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'));
  assert(png||bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP','invalid PNG/WebP');
  if(rect!==undefined){
    assert(png&&bytes.length>=24&&bytes.toString('ascii',12,16)==='IHDR','grid sheets require a PNG');
    assert(Array.isArray(rect)&&rect.length===4&&rect.every(Number.isSafeInteger),'invalid sprite rectangle');
    const [x,y,w,h]=rect;
    assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=bytes.readUInt32BE(16)&&y+h<=bytes.readUInt32BE(20),'sprite rectangle outside PNG');
  }
  if(!assets[key])assets[key]='data:image/'+(png?'png':'webp')+';base64,'+bytes.toString('base64');
  return key;
}
// An overlay is attached to one illustrated pose. Regions use the pose's
// local coordinate system and the grid cell's coordinates, respectively.
function overlay(root,layer,t,assets){
  const {file,grid,frames,regions,part='head',feather=0}=layer;
  const image=raster(root,file,assets);
  const url=assets[image];
  assert(url.startsWith('data:image/png;'),'overlays require PNG');
  const bytes=Buffer.from(url.slice(url.indexOf(',')+1,url.indexOf(',')+45),'base64');
  assert(bytes.length>=24&&bytes.toString('ascii',12,16)==='IHDR','invalid overlay PNG');
  assert(point(grid)&&grid.every(n=>Number.isInteger(n)&&n>=1&&n<=32),'invalid overlay grid');
  const cell=[bytes.readUInt32BE(16)/grid[0],bytes.readUInt32BE(20)/grid[1]];
  assert(cell.every(n=>Number.isInteger(n)&&n>=1&&n<=8192),'invalid overlay cells');
  assert(numeric(feather,0,.45)&&typeof part==='string'&&/^\w+$/.test(part),'invalid overlay placement');
  assert(frames&&Object.keys(frames).length&&Object.entries(frames).every(([f,i])=>
    String(t.rows[Number(f)-t.rows[0].f]?.f)===f&&Number.isInteger(i)&&i>=0&&i<grid[0]*grid[1]),'invalid overlay frames');
  assert(Array.isArray(regions)&&regions.length>=1&&regions.length<=32,'invalid overlay regions');
  const rect=v=>Array.isArray(v)&&v.length===4&&v.every(n=>numeric(n,-8192,8192))&&v[2]>0&&v[3]>0;
  for(const {source,target} of regions){
    assert(rect(source)&&rect(target)&&source.every(Number.isInteger)&&source[2]*source[3]<=4194304&&
      [0,1].every(i=>source[i]>=0&&source[i]+source[i+2]<=cell[i]),'region outside overlay cell');
  }
  return {image,part,grid,cell,frames,feather,regions};
}
function slot(root,item,t,assets){
  const {from,to,pin,end,behind=false}=item;
  assert(point(pin)&&(!to||point(end)&&length(delta(pin,end))>0),'bad slot anchors');
  assert(t.rows.every(e=>Object.hasOwn(e.points,from)&&(!to||Object.hasOwn(e.points,to)&&length(delta(e.points[from],e.points[to]))>0)),'unknown or collapsed joint pair');
  assert(numeric(item.scale??1,.001,20),'invalid slot scale');
  assert(numeric(item.radius??0,0,512),'invalid occlusion radius');
  assert(numeric(item.minimumWidth??0,0,20),'invalid minimum width');
  return {image:raster(root,item.file,assets),from,to,pin,end,behind,scale:item.scale??1,
    fallback:!!item.fallback,radius:item.radius??0,minimumWidth:item.minimumWidth??0};
}
function outfit(file,t,assets,fixes=[]){
  const spec=json(file),root=p.dirname(file);
  const items=Object.create(null);
  for(const [id,item] of Object.entries(spec.poses||{})){
    assert(/^[\w-]{1,64}$/.test(id)&&!Object.hasOwn(Object.prototype,id),'invalid pose name');
    const pins=item.pins|| (item.map?json(guard(root,p.resolve(root,item.map))).pins:{});
    assert(Object.entries(pins).every(([k,v])=>/^\w+$/.test(k)&&point(v)),'invalid pins '+id);
    const {at,scale=1,offset=[0,0],align='canvas'}=item;
    assert(numeric(scale,.001,20)&&point(offset)&&['canvas','feet','belt'].includes(align),'invalid placement '+id);
    const anchors=align==='feet'?['soleA','soleB']:align==='belt'?['belt']:[];
    for(const k of anchors)assert(point(pins[k])&&t.rows.every(e=>point(e.points[k])),'missing '+k);
    const {rect}=item;
    assert(!spec.cutRig||rect===undefined,'cut poses require a single source illustration');
    items[id]={at,image:raster(root,item.file,assets,rect),pins,scale,align,offset,...(rect?{rect}:{})};
    if(item.overlays){
      assert(Array.isArray(item.overlays)&&item.overlays.length<=16,'invalid overlay count');
      items[id].overlays=item.overlays.map(layer=>overlay(root,layer,t,assets));
    }
  }
  const slots=(spec.slots||[]).map(item=>slot(root,item,t,assets));
  const raw=Object.keys(items).length?match(t,items,spec):[];
  const track=structuredClone(raw),digest=sha(file);
  const decisions=fixes.filter(x=>x.skinSHA256===digest);
  assert(decisions.length<=1,'duplicate correction files');
  if(decisions.length){
    const change=decisions[0];
    assert(change.schema==='dafeiyu/pose-fixes-1'&&change.sourceSHA256===t.sourceSHA256&&t.sourceSHA256,'corrections refer to different motion');
    for(const [k,id] of Object.entries(change.use)){
      const i=Number(k)-t.rows[0].f,item=items[id];
      assert(Number.isInteger(i)&&track[i]&&item&&t.rows[i].hand===t.rows[item.at-t.rows[0].f].hand,'incompatible correction F'+k);
      track[i]={id,method:'override'};
    }
  }
  assert(slots.length||track.length,'empty outfit');
  if(spec.borrowSword)for(const [i,e] of t.rows.entries()){
    assert(point(e.points.grip)&&point(e.points.tip)&&point(items[track[i]?.id]?.pins['grip'+e.hand]),'missing grip F'+e.f);
  }
  const result={name:String(spec.name||p.basename(file)),sha256:digest,items,slots,track,raw,borrowSword:!!spec.borrowSword};
  if(spec.cutRig){
    const path=p.resolve(root,spec.cutRig),cut=json(path);
    assert(cut.schema==='jyc/key-pose-1'&&track.length,'expected an existing key-pose atlas');
    const views={};
    // For exported WebP use the delivery hash. The view hash can still
    // describe the earlier PNG from the cutting step.
    const manifest=p.resolve(p.dirname(path),'../manifest.json');
    const files=fs.existsSync(manifest)?json(manifest).files:[];
    const sealed=files?.find(x=>x.path==='rig/skin.json');
    if(sealed)assert(sealed.sha256===sha(path),'wrong delivery manifest');
    for(const [id,item] of Object.entries(items)){
      const v=cut.views[id];
      assert(v&&v.paint===item.image,'different illustration for cut view '+id);
      assert.deepEqual(v.pins,item.pins,'pins differ from cut pose '+id);
      const image=raster(p.dirname(path),v.file,assets);
      assert(!v.predict,'restore predictive atlas before binding '+id);
      const hash=sealed&&files.find(x=>x.path==='rig/'+v.file)?.sha256;
      assert(image===(hash||v.sha256),'atlas checksum mismatch '+id);
      const {pins,pieces,glow,runes,bone}=v;
      for(const layer of item.overlays??[])assert(pieces.some(x=>x.id===layer.part),'unknown overlay part '+layer.part);
      views[id]={image,pins,pieces,glow,runes,bone};
    }
    result.parts={views,...require('./take-rig.cjs').retarget(t,result)};
  }
  return result;
}

module.exports={match,outfit};
