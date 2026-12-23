import {pathToFileURL} from 'node:url';
import C from './core.cjs';
const {p,fs,fresh,full,guard,root,id,write,assert}=C;
export async function open(ctx,src){
 const {call,ev,delay,errors}=ctx;
 await call('Page.navigate',{url:pathToFileURL(p.join(src,'index.html')).href});
 for(let j=0;j<200;j++){await delay(100);if(await ev('!!window.motion?.ready'))break;if(errors.length)break}
 assert(await ev('!!window.motion?.ready'),'Failed to open '+(await ev('document.getElementById("loadnote")?.textContent')));
 await ev('motion.play(false)');
}
export const file=(dir,f,ext='.png')=>p.join(dir,'F'+String(f).padStart(2,'0')+ext);
export async function shot(ctx,dir,w,h,name){
 const {call,ev,delay}=ctx;
 await call('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
 await delay(150);
 const dim=await ev('({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight})');
 const img=await call('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
 write(p.join(dir,name+'.png'),Buffer.from(img.data,'base64'));
 return dim;
}
export default async function(ctx){
 const {ev,call,delay,errors}=ctx,src=guard(root,full(process.argv[3])),dest=fresh(p.join(src,'proof',id(process.argv[4])));
 await open(ctx,src);
 const frames=process.argv.slice(5).map(Number);assert(frames.every(f=>Number.isInteger(f)&&f>=0&&f<96));
 await ev('motion.seek(24)');
 console.log(await shot(ctx,dest,1260,940,'desktop'));
 console.log(await shot(ctx,dest,390,844,'mobile'));
 const report=await ev(`({gear:motion.engine.armory.weapon,views:motion.model.keys.length,range:motion.model.bounds})`);
 console.log(report);
 for(const f of frames)for(const name of ['halberd','sword','bare']){
    const pic=await ev(`(async()=>{await motion.seek(${f});await motion.equip('${name}');const c=document.getElementById('ink');return c.toDataURL().split(',')[1]})()`);
    write(file(p.join(dest,name),f),Buffer.from(pic,'base64'));
 }
}