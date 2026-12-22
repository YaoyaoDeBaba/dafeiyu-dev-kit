import I from './io.cjs';import {uri} from './board.mjs';
const {write,read,fs,keys,file}=I;
export async function init({ev}){
 await ev(fs.readFileSync('src/actor.js','utf8')+'\n'+fs.readFileSync('src/metric.js','utf8')+'\ntrue');
 await ev('(async()=>{window.D='+JSON.stringify(read('rig/runner.json'))+';window.A=await stage(Object.assign(document.createElement("canvas"),{width:1112,height:834}),D,"'+uri('rig/atlas.png')+'");return true})()')
}
export async function sample(f,marks,src){
 const c=Object.assign(document.createElement('canvas'),{width:1112,height:834}),g=c.getContext('2d',{willReadFrequently:true}),img=new Image();
 img.src=src;await img.decode();g.drawImage(img,0,0);const ref=g.getImageData(0,0,1112,834).data;
 const s=A.draw(f);g.clearRect(0,0,1112,834);g.drawImage(A.canvas,0,0);const raw=g.getImageData(0,0,1112,834).data;
 const m=measurement(),score=m.score(ref,raw,marks,s.bones);
 score.pose=s.bones;score.bad=s.bad;score.gl=A.g.getError();
 let snap=c.toDataURL().split(',')[1];
 const sheet=Object.assign(document.createElement('canvas'),{width:1470,height:928}),p=sheet.getContext('2d');
 const text=(x,y,t,size=20,color='#eff5f4')=>{p.font='500 '+size+'px "Microsoft YaHei UI"';p.fillStyle=color;p.fillText(t,x,y)};
 p.fillStyle='#101c25';p.fillRect(0,0,1470,928);
 text(18,45,'F'+String(f).padStart(2,'0')+'    /    整体定姿',29,'#ffcf8c');
 text(400,41,'主体  '+score.body+'       头颈肩  '+score.head+'       下颌背景差  '+score.error.gap+' px       露颈差（中 / 前）  '+score.error.middle+' / '+score.error.front+' px');
 const bg=p.createLinearGradient(0,100,0,735);bg.addColorStop(0,'#dde5df');bg.addColorStop(1,'#a9babc');
 for(let [i,pic]of [img,c].entries()){
   let X=18+i*722;text(X,86,['原片   ·   空圈为被遮点','骨架直绘   ·   1 : 1'][i]);
   p.fillStyle=bg;p.fillRect(X,105,710,681);p.drawImage(pic,221,81,750,698,X,105,710,661);
   if(!i)for(let name of marks.occluded){
    let [u,v]=marks.points[name];p.beginPath();p.arc(X+(u-221)*710/750,105+(v-81)*661/698,6,0,Math.PI*2);
    p.strokeStyle='#ffc876';p.lineWidth=2;p.stroke()
   }
 }
 text(18,834,'被遮点    '+marks.occluded.join('    '),18,'#c1d2d6');
 text(18,879,'原片支撑    '+marks.contact+'        骨架网格翻面    '+s.bad.length+'        固定相机   /   24 fps     ·     T-0135');
 let whole=sheet.toDataURL().split(',')[1];
 sheet.width=1446;sheet.height=1224;p.fillStyle='#101c25';p.fillRect(0,0,sheet.width,sheet.height);
 text(18,39,'F'+String(f).padStart(2,'0')+'     /     左为原片，右为骨架直绘',24,'#ffd69e');
 let row=0;
 for(let [title,x,y,w,h]of [['下颌、前领和两肩',480,220,266,168],['双臂、掌背与握点',436,358,314,184],['髋、膝、靴底',394,474,340,282]]){
  let Y=74+row*380;text(20,Y,title,19);
  let scale=Math.min(693/w,334/h);
  for(let [i,pic]of [img,c].entries()){let X=16+712*i; p.fillStyle='#ccd7d6';p.fillRect(X,Y+12,696,334);p.drawImage(pic,x,y,w,h,X+348-w*scale/2,Y+12,w*scale,h*scale)}
  row++;
 }
 return {score,snap,whole,detail:sheet.toDataURL().split(',')[1]}
}
export default async function(o){
 await init(o);let data={},marks=read('stage0/marks.json');
 for(let f of [0,4,8,10,2,14,16,18]){
  const res=await o.ev('('+sample+')(...'+JSON.stringify([f,marks[f],uri('stage0/'+file(f))])+')');
  const {score:s}=res;data[f]=s;
  for(let name of ['snap','whole','detail'])fs.writeFileSync('stage1/'+name+'-'+file(f),Buffer.from(res[name],'base64'));
  console.log(f,s.body,s.head,s.full,s.error,s.out.gap,s.bad.length,s.pass)
 }
 write('stage1/stills.json',data)
}
