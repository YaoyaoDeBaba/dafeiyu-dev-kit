import I from '../tools/io.cjs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
export default async function({call,ev,network,errors,delay}){
 const name=process.argv[3],run=name==='run',n=run?18:96;
 const result={name,errors,network},cache=[];
 for(let [mode,file]of Object.entries({base:run?'T0137-D/Loop/index.html':'T0137-E/attack/index.html',rig:'T0137-F/'+name+'/rig.html',plain:'T0137-F/'+name+'/plain.html'})){
  await call('Page.navigate',{url:'about:blank'});await delay(130);
  await call('Page.navigate',{url:pathToFileURL(path.resolve(file)).href});
  for(let j=0;j<180;j++){if(await ev(run?'!!window.motion?.paired':'!!window.motion?.ready'))break;await delay(70)}
  if(!await ev('!!window.motion'))throw Error(await ev('document.body.innerText.slice(0,250)'));
  await ev('motion.play(false);document.getElementById("alpha").click();true');
  const sums=await ev('('+async function(n){
    const canvas=document.getElementById('ink'),g=canvas.getContext('2d'),rows=[];
    // Stabilise Chromium’s readback surface before asking for the first sample.
    for(let j=0;j<6;j++){await motion.seek(0);g.getImageData(0,0,canvas.width,canvas.height)}
    for(let f=0;f<=n;f++){
       await motion.seek(f);
       const pix=g.getImageData(0,0,canvas.width,canvas.height).data;
       const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',pix));
       rows.push(Array.from(hash,x=>x.toString(16).padStart(2,'0')).join(''));
    }
    return rows
  }+')('+n+')');
  result[mode]={hash:I.sha(file),sums,loop:sums[n]===sums[0],different:[]};
  result[mode].different=sums.flatMap((k,i)=>k===result.base.sums[i]?[]:[i]);
  if(mode==='base'||result[mode].different.length){
    const scores=[];
    for(let f=0;f<n;f++){
      if(mode!=='base'&&!result[mode].different.includes(f))continue;
      if(mode==='base')cache[f]=await ev('(async()=>{await motion.seek('+f+');return document.getElementById("ink").toDataURL()})()');
      else scores.push(await ev('('+async function(f,url){
        await motion.seek(f);const im=new Image();im.src=url;await im.decode();
        const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
        const a=g.getImageData(0,0,c.width,c.height).data,b=document.getElementById('ink').getContext('2d').getImageData(0,0,c.width,c.height).data;
        let max=0,alpha=0,straight=0,changed=0,sse=0;
        for(let i=0;i<a.length;i+=4){
          if(a[i]===b[i]&&a[i+1]===b[i+1]&&a[i+2]===b[i+2]&&a[i+3]===b[i+3])continue;
          changed++;alpha=Math.max(alpha,Math.abs(a[i+3]-b[i+3]));
          for(let j=0;j<3;j++){const v=Math.abs(a[i+j]*a[i+3]-b[i+j]*b[i+3])/255;max=Math.max(max,v);straight=Math.max(straight,Math.abs(a[i+j]-b[i+j]));sse+=v*v}
        }
        return {f,max,alpha,straight,changed,sse}
      }+')('+f+',"'+cache[f]+'")'))
    }
    result[mode].scores=scores;console.log(scores.slice(0,2))
  }
  console.log(name,mode,'frame differences',result[mode].different);
 }
 I.write('T0137-F/'+name+'/play.json',result);
 if(!Object.keys(result).slice(3).every(k=>result[k].loop&&!result[k].different.length))throw Error('render mismatch');
}
