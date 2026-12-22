const fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto'),P=require('./pixels.cjs');
process.chdir(require('node:path').resolve(__dirname,'..'));
const W=1112,H=834,keys=[0,2,4,8,10,14,16,18],frames=Array.from({length:19},(_,i)=>i),held=frames.filter(f=>!keys.includes(f));
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const exec=(cmd,args,options={})=>cp.execFileSync(cmd,['-loglevel','error',...args],{windowsHide:true,maxBuffer:120e6,...options});
function reference(ids=keys){
 const sel=ids.map(f=>'eq(n\\,'+f+')').join('+'),n=W*H*4;
 const rgb=exec('ffmpeg',['-i','input/run_loop.mp4','-vf','select='+sel,'-frames:v',String(ids.length),'-fps_mode','passthrough','-pix_fmt','rgba','-f','rawvideo','-']);
 if(rgb.length!==ids.length*n)throw Error('frame count');return Object.fromEntries(ids.map((f,i)=>[f,rgb.subarray(n*i,n*(i+1))]))
}
const file=(f,ext='png')=>'F'+String(f).padStart(2,'0')+'.'+ext;
module.exports={fs,sha,write,read,exec,keys,held,frames,W,H,reference,file,...P};
if(require.main===module){for(let [f,b]of Object.entries(reference()))P.png('stage0/'+file(f),W,H,b);console.log('Only key frames:',keys)}
