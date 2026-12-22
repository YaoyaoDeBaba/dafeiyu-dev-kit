import I from '../../tools/io.cjs';
import {uri} from '../../tools/board.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const D='T0137-D/Loop/';
function artwork(){
 const mk=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;let g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';return g};
 const txt=(g,t,x,y,size,col,align='left',font='Microsoft YaHei',weight=500)=>{
   g.fillStyle=col;g.font=weight+' '+size+'px "'+font+'","PingFang SC",sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillText(t,x,y)
 };
 function rect(g,x,y,w,h,r,color){
   g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
 }
 function badge(g,t,x,y,font=22,width=81){
   rect(g,x,y,width,42,9,'#172d2acc');
   txt(g,t,x+width/2,y+22,font,'#fffdf5','center','Microsoft YaHei',600)
 }
 const bg=paperStage(),data={};
 const snap=g=>g.canvas.toDataURL('image/png').split(',')[1];
 async function capture(f,url){
   const src=new Image();src.src=url;await src.decode();
   const ref=mk(800,692);ref.drawImage(src,-190,-72);
   motion.seek(f-57);
   const ink=mk(800,692);ink.drawImage(motion.pack.R.surface,-190,-72);
   const finished=mk(800,692);finished.drawImage(bg,0,0,800,692);finished.drawImage(document.getElementById('ink'),0,0);
   data[f]={ref:ref.canvas,ink:ink.canvas,finished:finished.canvas};return snap(finished)
 }
 function sync(f,speed){
   const g=mk(864,1536);g.fillStyle='#182f2e';g.fillRect(0,0,864,1536);
   const {ref,finished}=data[f];g.drawImage(ref,0,0,864,747);g.drawImage(finished,0,789,864,747);
   badge(g,'原片',24,24,23,87);badge(g,'骨骼动画',24,813,23,139);
   txt(g,speed===1?'原速  1×':'慢放  ¼×',24,769,22,'#fff9ef');
   for(let k=0;k<18;k++){
     g.fillStyle=k===f-57?'#ff996c':k<f-57?'#d0ded4':'#59726b';
     g.beginPath();g.arc(213+k*26,768,k===f-57?6.8:3.2,0,Math.PI*2);g.fill()
   }
   txt(g,'F'+f,838,768,23,'#f8f4e7','right','Consolas',600);
   return snap(g)
 }
 function board(detail){
   const ink='#18302e',red='#bc452e',muted='#536962';
   const list=detail?[
     [67,'头颈与肩甲',300,112,290,255],
     [61,'手腕与腰甲',238,298,280,162],
     [69,'膝弯与衣摆',190,411,350,273],
     [72,'蹬地与靴底',243,431,312,256]
   ]:[[57,'腾空'],[61,'右脚支撑'],[65,'换腿'],[70,'左脚支撑']];
   const w=1200,pad=32,gap=14,inner=(w-2*pad-gap)/2;
   const heights=list.map(([f,k,x=0,y=0,w=800,h=692])=>Math.round(inner*h/w));
   const h=159+heights.reduce((a,v)=>a+v+15,0)+20;
   const g=mk(w,h);
   g.fillStyle='#f5f3ea';g.fillRect(0,0,w,h);
   txt(g,'姜月初',pad,54,55,ink,'left','KaiTi',700);
   rect(g,pad+180,31,78,45,7,red);txt(g,'跑步',pad+219,54,27,'#fffaf1','center','Microsoft YaHei',600);
   txt(g,detail?'局部对照':'单循环 · 0.75 秒',w-pad,55,29,muted,'right');
   g.fillStyle='#d6dcd3';g.fillRect(pad,93,w-pad*2,2);
   txt(g,'原片',pad+inner/2,129,31,ink,'center','Microsoft YaHei',600);
   txt(g,'骨骼动画',w-pad-inner/2,129,31,ink,'center','Microsoft YaHei',600);
   let yy=159;
   list.forEach(([f,label,x=0,y=0,sw=800,sh=692],i)=>{
      const {ref,finished,ink}=data[f],height=heights[i];
      for(const side of [0,1]){
         const xx=pad+(inner+gap)*side;
         g.save();g.beginPath();g.roundRect(xx,yy,inner,height,12);g.clip();
         if(side&&detail){g.fillStyle='#ccd8d5';g.fillRect(xx,yy,inner,height)}
         g.drawImage(side?(detail?ink:finished):ref,x,y,sw,sh,xx,yy,inner,height);
         g.restore();
      }
      badge(g,'F'+f,pad+12,yy+12,23,73);
      if(!detail)badge(g,label,pad+inner+gap+12,yy+12,22,label.length*23+22);
      yy+=height+15;
   });
   return snap(g)
 }
 return {capture,sync,board}
}
async function encode(name,blocks){
 const args=['-nostdin','-loglevel','error','-y','-f','image2pipe','-framerate','24','-codec:v','png','-i','pipe:0','-vf','scale=out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int','-an','-c:v','libx264','-crf','15','-threads','5','-preset','fast','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',D+name];
 const p=spawn('ffmpeg',args,{windowsHide:true,stdio:['pipe','ignore','inherit']}),closed=once(p,'close');
 for(let block of blocks)if(!p.stdin.write(block))await once(p.stdin,'drain');p.stdin.end();
 const [code]=await closed;if(code!==0)throw Error('encode '+code);
 console.log(name,blocks.length,'frames',I.fs.statSync(D+name).size)
}
export default async function({call,ev,delay,errors}){
 await call('Page.navigate',{url:pathToFileURL(path.resolve(D+'index.html')).href});
 for(let i=0;i<180;i++){if(await ev('!!window.motion?.paired'))break;if(errors.length)throw Error('motion page');await delay(80)}
 await ev('motion.seek(0);window.art=('+artwork+')();true');
 const main=[],paired=[],slow=[];
 const pic=async script=>Buffer.from(await ev(script),'base64');
 for(let f=57;f<=74;f++){
   main.push(await pic('art.capture('+f+','+JSON.stringify(uri(D+'data/'+I.file(f)))+')'));
   paired.push(await pic('art.sync('+f+',1)'));slow.push(await pic('art.sync('+f+',.25)'))
 }
 if(!process.argv.includes('single'))I.fs.writeFileSync(D+'compare.png',await pic('art.board(false)'));
 if(!process.argv.includes('single'))I.fs.writeFileSync(D+'detail.png',await pic('art.board(true)'));
 const times=(frames,n)=>Array.from({length:n},()=>frames).flat();
 await encode('cycle.mp4',main);
 if(process.argv.includes('single'))return;
 await encode('run.mp4',times(main,8));
 await encode('compare.mp4',[...times(paired,4),...times(slow.flatMap(x=>times([x],4)),2)]);
}
