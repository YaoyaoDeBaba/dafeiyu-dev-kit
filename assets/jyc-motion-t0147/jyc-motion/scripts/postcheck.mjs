import {pathToFileURL} from 'node:url';
import c from './core.cjs';
const {p,fs,json,write,sha,files}=c;
export default async function({call,ev,network,errors,delay}){
 const cfg=json(process.argv[3]),D=cfg.dest;
 const report={count:cfg.count+1,network,errors,differences:{},sums:{},gpu:[]};
 for(const [mode,file] of Object.entries({source:p.join(cfg.base,'index.html'),plain:p.join(D,'plain.html'),shared:p.join(D,'shared.html')})){
   await call('Page.navigate',{url:'about:blank'});await delay(120);
   await call('Page.navigate',{url:pathToFileURL(file).href});
   const ready=cfg.action==='run'?'!!window.motion?.paired':'!!window.motion?.ready';
   let ok=false;for(let i=0;i<360;i++){if(await ev(ready)){ok=true;break}await delay(70)}
   if(!ok)throw Error('preview startup failed: '+mode+' '+await ev('document.body.innerText.slice(0,260)'));
   const sums=await ev('('+async function(n){
     motion.play(false);
     if(!motion.transparent)document.getElementById('alpha').click();
     const canvas=document.getElementById('ink'),g=canvas.getContext('2d'),rows=[];
     for(let j=0;j<6;j++){await motion.seek(0);g.getImageData(0,0,canvas.width,canvas.height)}
     for(let f=0;f<=n;f++){
       await motion.seek(f);
       const pix=g.getImageData(0,0,canvas.width,canvas.height).data;
       if(!pix.some((v,i)=>i%4===3&&v>0)||!pix.some((v,i)=>i%4===3&&v===0))throw Error('missing transparent foreground '+f);
       const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',pix));
       rows.push(Array.from(hash,x=>x.toString(16).padStart(2,'0')).join(''));
     }return rows
   }+')('+cfg.count+')');
   report.sums[mode]={html:sha(file),frames:sums,loop:sums.at(-1)===sums[0]};
   report.differences[mode]=sums.flatMap((v,i)=>report.sums.source.frames[i]!==v?[i]:[]);
   console.log(mode,report.differences[mode].length,report.sums[mode].loop);
 }
 for(const folder of ['plain/atlas','shared/atlas',...cfg.series.map(x=>x.name)]){
   const list=files(p.join(D,folder));const f=list[Math.floor(list.length/2)];
   const measured=await ev('('+async function(data){
     const im=new Image();im.src=data;await im.decode();
     const gl=document.createElement('canvas').getContext('webgl2');
     if(!gl)return {supported:false};
     const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
     const error=gl.getError();gl.deleteTexture(tex);return {supported:true,width:im.width,height:im.height,error}
   }+')("data:image/webp;base64,'+fs.readFileSync(f).toString('base64')+'")');
   report.gpu.push({file:c.rel(D,f),...measured});
 }
 report.ok=Object.values(report.sums).every(x=>x.loop)&&Object.values(report.differences).every(x=>!x.length)&&!network.length&&!errors.length&&report.gpu.every(t=>!t.error);
 write(p.join(D,'play.json'),report);if(!report.ok)throw Error('runtime mismatch, see '+D);
}
