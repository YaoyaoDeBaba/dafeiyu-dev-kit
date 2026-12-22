// Boundary proof only. F75 is an independent reference image at the return time, never a plate.
import I from '../../tools/io.cjs';
import {uri} from '../../tools/board.mjs';
const D='T0137-D/Loop/';
export default async function({ev}){
 const images=['render/F74.png','render/F57.png','data/F75.png','render/F75.png'].map(p=>uri(D+p));
 const png=await ev('('+async function(images){
   const frames=await Promise.all(images.map(async url=>{let a=new Image();a.src=url;await a.decode();return a}));
   const c=document.createElement('canvas');c.width=1200;c.height=1420;
   const g=c.getContext('2d');g.imageSmoothingQuality='high';g.fillStyle='#f5f3ea';g.fillRect(0,0,c.width,c.height);
   function line(t,x,y,s,color='#18302e',family='Microsoft YaHei',strong=false){
     g.fillStyle=color;g.font=(strong?'bold ':'')+s+'px "'+family+'",sans-serif';g.textBaseline='middle';g.fillText(t,x,y)
   }
   line('姜月初',32,53,55,'#18302e','KaiTi',true);line('循环接缝',230,54,31,'#b8422b','Microsoft YaHei',true);
   line('24 fps    /    0.75 秒',930,54,25,'#52665f');
   g.fillStyle='#ccdad3';g.fillRect(32,93,1136,2);
   function pair(which,y,labels,clip){
     const w=560,h=Math.round(clip[3]*w/clip[2]);
     for(let i=0;i<2;i++){
       const p=which+i,x=i?608:32;
       line(labels[i],x,y-35,28);
       g.save();g.beginPath();g.roundRect(x,y,w,h,12);g.clip();g.fillStyle='#cbd9d5';g.fillRect(x,y,w,h);
       const [a,b,u,v]=clip;
       g.drawImage(frames[p],a+(p===2?190:0),b+(p===2?72:0),u,v,x,y,w,h);g.restore()
     }
   }
   pair(0,170,['成品末帧   F74','成品首帧   F57'],[0,0,800,692]);
   line('相邻两帧的可见关节最大位移为 3.61 像素。',32,694,26,'#52665f');
   g.fillStyle='#ccdad3';g.fillRect(32,736,1136,2);
   pair(2,815,['原片下一帧   F75','循环回接   F57'],[158,396,390,296]);
   line('回接复用首帧。原片 F75 的衣摆、靴缘和发梢仍有差异。',32,1290,26,'#52665f');
   line('下半身检测框内有 402 个核心像素未重合，均在外轮廓。',32,1341,26,'#52665f');
   return c.toDataURL().split(',')[1]
 }+')('+JSON.stringify(images)+')');
 I.fs.writeFileSync(D+'seam.png',Buffer.from(png,'base64'))
}
