import I from '../../tools/io.cjs';
import {start,plan,D} from './render.mjs';
const {fs}=I;
// Keep the verified B2 solver. The standalone player consumes precut, independently replaceable
// parts in texture pages, so a phone never has to key the green-screen source to run the animation.
function compile(read,setup) {
 const src=read('T0137-A/rig.js');
 const code=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);if(i<0||j<i)throw Error(a);return src.slice(i,j)};
 const math=code(' const need=',' const modes=')+code(' const dist=',' function under(')+code(' function matrix(l,b)',' const snap=');
 const motion=setup.slice(setup.indexOf('function controlled('),setup.indexOf('function cleanViews('))+
   setup.slice(setup.indexOf('function makeCover('),setup.indexOf('function inspectMotion('));
 if(['function controlled(','function makeStride(','function makeCover('].some(s=>!motion.includes(s)))throw Error('B2 program');
 let body=load.toString().replace('/*SOLVER*/',motion.replace('aligned.set(key,','if(aligned.size>28)aligned.delete(aligned.keys().next().value);aligned.set(key,')).replace('/*MATH*/',math);
 new Function(body);return body;
}
async function load(model,urls) {
 /*SOLVER*/
 const {actor,keys,rules,take,plan,views}=model;
 const {size:[W,H],rest,order,planes,joints,parts}=actor,bind=keys[rest];
 const make=(w=W,h=H)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const ctx=c=>c.getContext('2d',{willReadFrequently:true}),surface=make(),g=ctx(surface),plates={};
 for(const [view,page] of Object.entries(views)){
   const img=new Image();img.src=urls[view];await img.decode();
   if(img.width!==page.width||img.height!==page.height)throw Error('atlas '+view);
   const list=plates[view]={};
   for(const [id,r] of Object.entries(page.parts)){
     const {x,y,u,v,w,h,markers}=r,tile=make(w,h);
     ctx(tile).drawImage(img,u,v,w,h,0,0,w,h);
     list[id]={id,view,x,y,markers,B:keys[view],tile,...parts[id]};
   }
   img.removeAttribute('src');
 }
 const pieces=order.map(k=>plates[rest][k]);
 /*MATH*/
 const R={actor,plates,keys,surface,make,ctx,draw,map,dist,matrix,need,valid,order,joints,W,H,bind,pieces,check};
 const clip=makeStride(R,take,plan,rules,controlled);
 return {R,clip};
}
function atlas(id){
 const {R}=live,bank=R.plates[id],items=Object.values(bank).sort((a,b)=>b.tile.height-a.tile.height),gap=3;
 let win=null;
 for(let w=688;w<=1536;w+=16){
   let space=[],parts={},bottom=gap;
   for(let l of items){
     const {width,height}=l.tile;
     if(width+gap*2>w)throw Error('plate too wide');
     let row=space.filter(t=>t.x+width+gap<=w&&t.h>=height).sort((a,b)=>a.h-b.h)[0];
     if(!row){row={x:gap,y:bottom,h:height};space.push(row);bottom+=height+gap}
     parts[l.id]={x:l.x,y:l.y,u:row.x,v:row.y,w:width,h:height,markers:l.markers};
     row.x+=width+gap
   }
   const area=w*bottom;
   if(!win||win.area>area)win={parts,area,width:w,height:bottom}
 }
 const out=R.make(win.width,win.height),p=R.ctx(out);
 for(let [key,r]of Object.entries(win.parts))p.drawImage(bank[key].tile,r.u,r.v);
 return {...win,png:R.snap(out)}
}
export default async function(api){
 let setup='';
 const t=await start({...api,ev:s=>{if(s.includes('const clip=makeStride(live.R'))setup=s;return api.ev(s)}});
 fs.mkdirSync(D+'rig/atlas',{recursive:true});fs.mkdirSync(D+'rig/reference',{recursive:true});
 const config=await api.ev('(()=>{const {R,rule}=live,{donors,...actor}=R.actor;return {actor,keys:R.keys,rules:rule,take:cfg.take,stats:R.material.stats}})()');
 const {actor,keys,rules,take,stats}=config;
 const views={},references={};
 let size=0,count=0;
 for(const f of plan.keys){
   const {png,...spec}=await api.ev('('+atlas+')('+f+')');
   const file='atlas/'+I.file(f);views[f]={file,...spec};
   const data=Buffer.from(png,'base64');size+=data.length;count+=Object.keys(spec.parts).length;
   fs.writeFileSync(D+'rig/'+file,data);
 }
 // Reference-only thumbnails are isolated from the rig. Each exposure keeps its original source.
 await api.ev('window.original=async function(s){const img=new Image();img.src=s;await img.decode();const c=live.R.make(800,692);live.R.ctx(c).drawImage(img,-190,-72);return c.toDataURL("image/jpeg",.967).split(",")[1]};true');
 for(let f=57;f<=74;f++){
    const src=fs.readFileSync(t.job.references[f]).toString('base64');
    const jpeg=await api.ev('original("data:image/png;base64,'+src+'")');
    const file='reference/'+I.file(f,'jpg');references[f]=file;
    fs.writeFileSync(D+'rig/'+file,Buffer.from(jpeg,'base64'))
 }
 const timing={runs:plan.runs,events:plan.events,phase16:plan.phase16};
 const pack={format:'jyc-motion/B2',actor,keys,rules,views,take,plan:timing,contacts:I.read(D+'data/contacts.json'),viewport:[190,72,800,692]};
 I.write(D+'rig/jyc-run.json',pack);
 I.write(D+'rig/compare.json',references);
 fs.writeFileSync(D+'rig/player.js',compile(api.read,setup));
 I.write(D+'rig/stats.json',{size,count,slots:actor.order.length,bindPoints:Object.keys(keys['57']).length,donors:plan.keys.length,pixels:Object.values(views).reduce((s,v)=>s+v.area,0),stats});
 console.log('motion',count,'layers',size,'bytes',actor.order.length,'slots')
}
