import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
export default async function open({root,ev,call,delay},live=false){
 const size=async(width,height)=>{
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await delay(160)
 };
 await size(1440,900);await call('Page.navigate',{url:pathToFileURL(root+'/index.html').href+(live?'':'?test')});
 for(let i=0;i<150;i++){await delay(100);if(await ev('!!window.ready'))break}
 if(!await ev('window.ready'))throw Error(await ev('document.body.innerText.slice(0,300)'));
 const snap=async(name)=>{await delay(160);let r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(root+'/shots/'+name+'.png',Buffer.from(r.data,'base64'))};
 return {size,snap}
}
