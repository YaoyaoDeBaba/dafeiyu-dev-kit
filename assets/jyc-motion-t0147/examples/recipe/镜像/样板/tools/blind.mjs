import I from './io.cjs';import {init} from './poses.mjs';
export default async function(o){
 await init(o);await o.ev(o.read('src/inspect.js')+';true');
 const r=await o.ev(`(()=>{
 const plate=Object.assign(document.createElement('canvas'),{width:1440,height:1170}),g=plate.getContext('2d');
 g.fillStyle='#ccd7d9';g.fillRect(0,0,1440,1170);g.fillStyle='#121921';g.font='18px monospace';
 let data={};
 [0,1,2,4,5,6,7,8,9,10,12,13,14,16,17,18].forEach((f,i)=>{
   const u=i%4*360,v=(i>>2)*292;
   data[f]=inspect(A,f);g.drawImage(A.canvas,344,338,425,433,u+40,v,280,285);
   g.fillText('F'+f,u+10,v+30);g.fillText(data[f].contact,u+10,v+55)
 });return {png:plate.toDataURL().split(',')[1],data}
 })()`);I.fs.writeFileSync('work/blind.png',Buffer.from(r.png,'base64'));I.write('work/blind.json',r.data);console.log(Object.entries(r.data).map(([f,s])=>[f,s.bottom,s.leak]))
}
