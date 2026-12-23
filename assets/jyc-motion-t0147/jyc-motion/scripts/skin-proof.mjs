import {pathToFileURL} from 'node:url';
import C from './core.cjs';
import W from './wardrobe.cjs';
const {fs,p,id,assert,write,fresh,mkdir,guard,sha,record,crypto}=C;
const frame=f=>'F'+String(f).padStart(2,'0')+'.png';
const pilot=[0,9,10,22,23,24,46,58,70,81,82,95];
const all=Array.from({length:97},(_,i)=>i);
const binary=url=>Buffer.from(url.slice(url.indexOf(',')+1),'base64');
const hex=b=>crypto.createHash('sha256').update(b).digest('hex');
export default async function(ctx){
 const {ev,call,delay,network,errors}=ctx,tag=id(process.argv[3]),mode=id(process.argv[4]),dir=W.batch(tag);
 const variant=mode.replace(/^desk-/,'');
 const desk=mode==='desk'||mode.startsWith('desk-');
 assert(['base','pilot','full','desk','plain','shared'].includes(variant),'unknown mode '+mode);
 const source=['plain','shared'].includes(variant)?p.join(dir,'post',variant):dir;
 const out=fresh(p.join(dir,'proof',mode)),page=p.join(source,'index.html');
 await call('Page.navigate',{url:pathToFileURL(page).href});
 let ready=false;
 for(let j=0;j<240;j++){await delay(100);ready=await ev('!!window.motion?.ready');if(ready||errors.length)break}
 assert(ready,'load error: '+await ev("document.getElementById('loadnote')?.textContent"));
 if(desk)return (await import('./skin-controls.mjs')).default(ctx,dir,out,page);
 const has=await ev("motion.play(false);document.getElementById('alpha').click();!!motion.model.skin"); 
 assert.equal(has,mode!=='base');
 await ev('('+tools.toString()+')()');
 const local=p.join(W.attack(),'work','matte');
 const refRoot=process.env.JYC_REFERENCE||(fs.existsSync(p.join(local,'F00.png'))?local:C.full('examples/attack/frames/work/matte'));
 const rows=[],range=mode==='pilot'?pilot:all;
 const full=mode==='full',keep=full||mode==='pilot',base=mode==='base';
 for(const f of range){
   const cnt=await ev('(async()=>{window.payload=JSON.stringify(await window.take('+f+','+keep+','+base+'));return payload.length})()');
   let src=''; for(let a=0;a<cnt;a+=1024000)src+=await ev('payload.slice('+a+','+(a+1024000)+')');
   const ret=JSON.parse(src);
   const png=binary(ret.ink);delete ret.ink;
   const hash=hex(png);ret.frameHash=hash;
   if(keep||base)write(p.join(out,'matte',frame(f)),png);
   if(base){
     const original=p.join(refRoot,frame(f));
     ret.refHash=sha(original);ret.same=hash===ret.refHash;
   }
   if(keep){
     write(p.join(out,'render',frame(f)),binary(ret.render));delete ret.render;
     if(ret.ref){write(p.join(out,'default',frame(f)),binary(ret.ref));delete ret.ref}
   }
   rows.push(ret);
 }
 const mismatch=rows.filter(x=>x.same===false).map(x=>x.f);
 const end=mode==='pilot'?null:rows[0].frameHash===rows.at(-1).frameHash;
 const summary={mode,count:rows.length,mismatch,end,light:rows.filter(x=>x.f<96&&x.light).length,hit:rows.filter(x=>x.e.hit).map(x=>x.f),network,errors};
 if(full||base){
   const geom=await import('./skin-geom.mjs');
   summary.geometry=await geom.default(ev,out,has);
 }
 const check={page:record(page),summary,rows};
 write(p.join(out,'frames.json'),check);
 console.log(JSON.stringify(summary));
 assert(!mismatch.length,'default transparent frame mismatch F'+mismatch.join(',F'));
 if(end!==null)assert(end,'loop mismatch');
}
function tools(){
 const M=window.motion,E=M.engine;
 const canvas=(w=1240,h=952)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const ink=document.getElementById('ink'),plate=canvas(),ref=canvas(),paper=paperStage(1240/952);
 const g=plate.getContext('2d'),d=ref.getContext('2d',{willReadFrequently:true});
 window.take=async(f,keep,base)=>{
   await M.seek(f);
   const z=E.pose(f),img=await E.page(z.key);
   const info={f,e:z.e,pose:z.key,light:E.base.lightKey(z),points:z.b,ink:ink.toDataURL(),n:z.layers.length,blades:z.layers.filter(t=>t.id.startsWith('blade_')).map(l=>l.id)};
   if(keep){
      d.clearRect(0,0,1240,952);E.draw(d,img,z,{skin:false});info.ref=ref.toDataURL();
      g.drawImage(paper,0,0,1240,952);E.shadow(g,z);g.drawImage(ink,0,0);info.render=plate.toDataURL();
   }
   return info;
 };
}