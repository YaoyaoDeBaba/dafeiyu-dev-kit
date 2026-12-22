import I from '../../tools/io.cjs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
export const D='T0137-E/attack/';
export async function open({ev,call,delay,errors},width=1100,height=940){
 const size=async(width,height,mobile=true)=>call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
 await size(width,height,width<=540);
 await call('Page.navigate',{url:pathToFileURL(path.resolve(D+'index.html')).href});
 for(let i=0;i<200;i++){
   if(await ev('!!window.motion?.ready'))break;
   if(errors.length)throw Error('load failed');
   await delay(90)
 }
 if(!await ev('!!window.motion?.ready'))throw Error(await ev('document.body.innerText.slice(0,450)'));
 await ev('motion.seek(0)');return size
}
export const put=(url,name)=>I.fs.writeFileSync(D+name,Buffer.from(url.split(',').at(-1),'base64'));
export async function shot({ev,call,delay},name){
 await delay(180);
 const img=await call('Page.captureScreenshot',{format:'png',fromSurface:true});
 put(img.data,'work/check/'+name+'.png');
 return ev('({page:[innerWidth,innerHeight],size:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],area:[...document.querySelectorAll(".pane")].map(n=>[n.clientWidth,n.clientHeight])})')
}
