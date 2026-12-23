'use strict';
// Each art layer has a real installation axis. The recipe supplies a chain,
// a list in depth order, and masks in film coordinates. Opaque guards may
// overlap at physical sockets only. Never encode a full-frame fallback.
const {assert,fs,p,root,read,json,sha,write,copy,rel,guard,id,mkdir,run,record,fresh,actionDir,product,modelFile}=require('./core.cjs');
const sprite=require('./sprite-source.cjs');
const asset=n=>p.resolve(__dirname,'../assets',n);
const {png}=require('../assets/pixels.cjs'),material=require('../assets/materials.cjs');
const pad=i=>'F'+String(i).padStart(2,'0');
const rawRoot=()=>process.env.JYC_RAW||'C:/Users/htsd/Downloads/原始资产/角色-姜月初';
const get=(a,b)=>{const dir=actionDir(a,b),file=p.join(dir,'recipe','action.cjs'),recipe=require(file);return {dir,file,recipe,cfg:recipe.config,output:product(a,b),input:p.join(dir,'input')}};
const series=(n,start=0)=>Array.from({length:n},(_,i)=>i+start);
function frame(ctx,i){
 const {width:w,height:h,frames}=ctx.cfg;assert(Number.isInteger(i)&&i>=0&&i<=frames);
 const fd=fs.openSync(p.join(ctx.input,'source.rgba'),'r'),buf=Buffer.alloc(w*h*4);
 try{assert.equal(fs.readSync(fd,buf,0,buf.length,i*buf.length),buf.length)}finally{fs.closeSync(fd)}
 return buf;
}
function sample(a,b){
 assert(!['run','attack'].includes(a),'use build for a verified example');
 const project=p.join(root,'projects',id(a));
 const dir=fresh(actionDir(a,b)),recipeDir=p.join(dir,'recipe');
 for(const file of require('./core.cjs').files(project))copy(file,p.join(recipeDir,rel(project,file)));
 const ctx=get(a,b),{recipe,cfg,input}=ctx;
 const {width:w,height:h,frames:n,start=0,fps}=cfg;
 assert(cfg.id===a&&n>1&&Number.isInteger(n)&&Number.isInteger(start)&&start>=0&&fps>0&&w>0&&h>0);
 mkdir(input);
 const raw=p.join(input,'source.rgba');
 let source,trace;
 if(recipe.fixture){
   assert.equal(a,'fixture');source={probe:'generated dummy, no source footage'};const fd=fs.openSync(raw,'wx');
   try{for(let f=0;f<=n;f++)fs.writeSync(fd,recipe.fixture(f%n))}finally{fs.closeSync(fd)}
 }else{
   const src=guard(rawRoot(),p.resolve(rawRoot(),cfg.source));assert.equal(sha(src).toUpperCase(),cfg.sha256.toUpperCase(),'film changed');
   trace=sprite.sample(src,input,cfg,start,n+1,sprite.mode(recipe));
   source={...record(src,rawRoot()),probe:{codec_name:trace.codec,width:w,height:h,avg_frame_rate:trace.rate,nb_frames:String(trace.sourceFrames)}};
 }
 assert.equal(fs.statSync(raw).size,(n+1)*w*h*4);
 const ref=p.join(input,'ref');mkdir(ref);
 const rargs=['-v','error','-f','rawvideo','-s',w+'x'+h,'-pix_fmt','rgba','-framerate',String(fps),'-i',raw];
 run('ffmpeg',[...rargs,'-frames:v',String(n),'-q:v','2','-pix_fmt','yuvj444p','-start_number','0',p.join(ref,'F%02d.jpg')]);
 const summary=[],keys=[],events=new Set(cfg.events||[]);let prev;const [l,t,r,bot]=cfg.bounds;
 assert([l,t,r,bot].every(Number.isInteger)&&0<=l&&l<r&&r<=w&&0<=t&&t<bot&&bot<=h);
 const threshold=cfg.motion||{mae:3.2,outline:.012,detail:.04};
 for(const f of series(n+1)){
   const cur=frame(ctx,f);let count=0,d=0,outline=0,detail=0;
   if(prev)for(let y=t;y<bot;y+=2)for(let x=l;x<r;x+=2){
    const k=(y*w+x)*4,mask=b=>b[k+1]-Math.max(b[k],b[k+2])<=(cfg.maskGreen??6);
    const u=mask(cur),v=mask(prev);if(!u&&!v)continue;
    const delta=Math.abs(cur[k]-prev[k])+Math.abs(cur[k+1]-prev[k+1])+Math.abs(cur[k+2]-prev[k+2]);
    count++;d+=delta;outline+=+(u!==v);detail+=+(delta>50)
   }
   count=Math.max(count,1);const stats={mae:d/count/3,outline:outline/count,detail:detail/count};
   if(f<n&&(!f||events.has(f)||Object.keys(threshold).some(k=>stats[k]>threshold[k])))keys.push(f);
   summary.push({f,ref:start+f,...stats,selected:keys.at(-1)===f});prev=cur;
 }
 const use=recipe.select?recipe.select(summary,keys):cfg.keys||keys;
 assert(use[0]===0&&use.every((v,i)=>Number.isInteger(v)&&v<n&&(!i||v>use[i-1]))&&[...events].every(f=>use.includes(f)),'keys/events');
 const inputs=require('./core.cjs').files(recipeDir).map(f=>record(f,recipeDir));
 const plan={source,rawSha:sha(raw),inputs,frames:n,start,endCheck:start+n,keys:use,candidates:keys,summary};
 if(trace){
   assert.equal(plan.rawSha,trace.rawSha,'sprite raw readback');
   plan.spriteSource=record(p.join(input,'sprite-source.json'),input);
   plan.videoMatte=trace.kind;
   if(trace.kind==='sprite')plan.spriteMatte=sprite.cache(ctx,trace);
 }
 write(p.join(dir,'sample.json'),plan);
 const cols=cfg.columns||4,rows=cfg.rows||4;
 run('ffmpeg',[...rargs,'-vf','crop='+(r-l)+':'+(bot-t)+':'+l+':'+t+',scale=300:-2,tile='+cols+'x'+rows+':padding=2:margin=2','-start_number','0',p.join(input,'sheet%02d.png')]);
 console.log(a,n,'display frames, endpoint excluded. Selected',use.join(','));
 return ctx;
}
function polyMask(poly,w,h,put){
 assert(poly.length>=3&&poly.every(pt=>pt.length===2&&pt.every(Number.isFinite)),'polygon');
 const ys=poly.map(t=>t[1]),a=Math.max(0,Math.floor(Math.min(...ys))),z=Math.min(h,Math.ceil(Math.max(...ys)));
 for(let y=a;y<z;y++){
   const xs=[];for(let i=0,j=poly.length-1;i<poly.length;j=i++){
     const [x0,y0]=poly[j],[x1,y1]=poly[i];
     if((y0>y+.5)!==(y1>y+.5))xs.push(x0+(x1-x0)*(y+.5-y0)/(y1-y0))
   }
   xs.sort((a,b)=>a-b);
   for(let i=0;i<xs.length;i+=2)for(let x=Math.max(0,Math.ceil(xs[i]-.5));x<Math.min(w,Math.ceil(xs[i+1]-.5));x++)put(x+y*w);
 }
}
function profile(c){
 const base=json(asset('materials.json')),m=c.material||{};
 return {...base,...m,crop:c.bounds,screen:{...base.screen,...m.screen},key:{...base.key,...m.key},spill:{...base.spill,...m.spill}};
}
function key(ctx,f){
 const {recipe,cfg}=ctx,{width:w,height:h}=cfg;
 const raw=frame(ctx,f);
 if(!recipe.fixture&&sprite.mode(recipe)==='sprite')return {raw,...sprite.keyed(ctx,f)};
 const mat=material(profile(cfg),w,h);
 const keyed=mat.keyImage({width:w,height:h,data:raw});
 recipe.refine?.(f,keyed.data,raw,keyed.flame);
 return {raw,data:keyed.data,stats:mat.stats};
}
function separate(ctx,f){
 const {cfg,recipe}=ctx,{width:w,height:h}=cfg;
 const {data,raw,stats}=key(ctx,f),pose=recipe.pose(f,{raw,data}),{points,parts,joints}=pose;
 assert(parts.length>=3&&joints.length>=1,'missing layer graph');
 const valid=pt=>pt?.length===2&&pt.every(Number.isFinite);
 for(const [name,pt]of Object.entries(points))assert(valid(pt),name);
 const owner=new Int16Array(w*h).fill(-1),ids=new Map();
 for(let [i,q]of parts.entries()){
   id(q.id);assert(!ids.has(q.id));ids.set(q.id,q);
   assert(valid(points[q.from])&&valid(points[q.to])&&q.from!==q.to,q.id+' sockets');
   assert(['hard','cloth','joint','light'].includes(q.kind),q.id+' kind');
   for(const poly of q.masks)polyMask(poly,w,h,k=>owner[k]=i);
 }
 for(const [at,u,v]of joints)for(const name of [u,v]){
   const q=ids.get(name);assert(q&&[q.from,q.to,q.pivot].includes(at),'unbound socket '+[name,at]);
 }
 recipe.assign?.({f,points,parts,raw,data,owner});
 const bins=parts.map(()=>[]);let missed=0,total=0;
 for(let k=0;k<owner.length;k++)if(data[k*4+3]){
   total++;if(owner[k]<0){missed++;continue}bins[owner[k]].push(k)
 }
 assert(missed===0,'unowned visible pixels: '+missed+' in F'+f);
 const tiles=parts.map((q,i)=>{
   const cells=bins[i];assert(cells.length,'empty slot '+q.id+' frame '+f);
   // Underlap is confined to approved opaque regions. No colour is generated.
   if(q.under)for(const poly of q.under)polyMask(poly,w,h,k=>{if(data[k*4+3]===255&&owner[k]!==i)cells.push(k)});
   let l=w,t=h,r=0,b=0;for(const k of cells){let x=k%w,y=Math.floor(k/w);l=Math.min(x,l);t=Math.min(y,t);r=Math.max(x,r);b=Math.max(y,b)}
   const tw=r-l+1,th=b-t+1,pixels=Buffer.alloc(4*tw*th);
   const words=new Uint32Array(data.buffer,data.byteOffset,w*h),dst=new Uint32Array(pixels.buffer,pixels.byteOffset,tw*th);
   for(const k of cells)dst[(Math.floor(k/w)-t)*tw+k%w-l]=words[k];
   const {masks,under,...meta}=q;
   return {...meta,n:cells.length,x:l,y:t,w:tw,h:th,pixels};
 });
 const W=Math.max(cfg.pageWidth||768,...tiles.map(t=>t.w+4));let x=2,y=2,rowH=0;
 for(const q of [...tiles].sort((a,b)=>b.h-a.h||b.w-a.w)){
   if(x+q.w+2>W){x=2;y+=rowH+4;rowH=0}
   q.u=x;q.v=y;rowH=Math.max(rowH,q.h);x+=q.w+4
 }
 const H=y+rowH+2,pix=Buffer.alloc(W*H*4);assert(Math.max(W,H)<=4096,'page exceeds 4096');
 for(const q of tiles){
   for(let j=0;j<q.h;j++)q.pixels.copy(pix,4*((q.v+j)*W+q.u),4*j*q.w,4*(j+1)*q.w);
   delete q.pixels;
   q.rects=[[q.u,q.v,q.w,q.h,q.x,q.y]];for(const k of ['u','v','w','h','x','y'])delete q[k];
 }
 const file='atlas/'+pad(f)+'.png';png(p.join(ctx.output,'rig',file),W,H,pix);
 return {view:{points,pieces:tiles,joints,file,width:W,height:H,hidden:pose.hidden||[]},audit:{f,missed,total,stats}};
}
function build(a,b){
 const ctx=get(a,b),{dir,cfg,recipe,input,output}=ctx;
 const plan=json(p.join(dir,'sample.json'));
 require('./core.cjs').verifyEntries(plan.inputs,p.join(dir,'recipe'));assert.equal(plan.rawSha,sha(p.join(input,'source.rgba')));
 fresh(output);mkdir(p.join(output,'rig/atlas'));
 const views={},audits=[];
 for(const f of plan.keys){const {view,audit}=separate(ctx,f);views[f]=view;audits.push(audit)}
 const timeline=series(cfg.frames).map(f=>{
   const key=plan.keys.findLast(v=>v<=f);
   const k={f,key,...recipe.control?.(f,key,views)};
   if(cfg.parent){
     const B={...views[key].points,...k.points},V={};let roots=0;
     assert.deepStrictEqual(Object.keys(cfg.parent).sort(),Object.keys(B).sort(),'unbound skeleton markers');
     for(const [point,parent] of Object.entries(cfg.parent)){
       assert(parent===null||Object.hasOwn(V,parent),'parent must precede bone '+point);
       if(parent===null)roots++;
       V[point]=B[point].map((v,j)=>v-(parent===null?0:B[parent][j]));
     }
     assert.equal(roots,1);k.local=V;delete k.points
   }
   return k;
 });
 const {fps,frames,width,height,bounds,title,subtitle,ground,chains,events,hand}=cfg;
 const model={schema:'jyc/2',id:a,title,subtitle,parent:cfg.parent,width,height,fps,frames,bounds,ground,chains,events,hand,keys:plan.keys,views,timeline};
 write(p.join(output,'rig',modelFile(a)),JSON.stringify(model));
 copy(asset('player.js'),p.join(output,'rig/player.js'));
 write(p.join(dir,'assembly.json'),{audits,authored:plan.keys.length,pieces:audits.reduce((s,z)=>s+views[z.f].pieces.length,0),material:plan.videoMatte==='sprite'?{engine:'dafeiyu-sprite/t0143',edge:'natural',sha256:plan.spriteMatte}:profile(cfg)});
 return ctx;
}
module.exports={get,sample,build,asset,rawRoot,frame,key,pad,series,polyMask};
