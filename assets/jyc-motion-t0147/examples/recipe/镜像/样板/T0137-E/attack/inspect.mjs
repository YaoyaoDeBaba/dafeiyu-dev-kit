import {open,shot,put} from './open.mjs';
export default async function(api){
 const {ev,call,delay}=api,size=await open(api,390,844);
 await ev('motion.seek(24)');console.log(await shot(api,'phone'));
 await ev('document.getElementById("compare").click();motion.seek(70)');console.log(await shot(api,'phone2'));
 await ev('document.getElementById("compare").click();document.getElementById("bone").click();motion.seek(14)');
 await size(1280,896,false);console.log(await shot(api,'pc'));
 await ev('document.getElementById("bone").click()');
 const sheets=[[0,9,10,12,13,14,17,18,20,21,22,24],[25,26,28,30,34,36,37,38,40,42,44,45],[46,47,48,49,53,54,56,57,58,59,60,61],[65,66,68,69,70,71,72,73,74,78,81,82],[84,86,90,92,93,94,95,0]];
 for(let i=0;i<sheets.length;i++){
 const z=await ev(`(async()=>{
   let frames=${JSON.stringify(sheets[i])},a=document.createElement('canvas');a.width=1488;a.height=382*Math.ceil(frames.length/3);
   let g=a.getContext('2d');g.imageSmoothingQuality='high';
   for(let [j,f]of frames.entries()){
     await motion.seek(f);let x=(j%3)*496,y=Math.floor(j/3)*382;
     g.fillStyle='#fbf8ee';g.fillRect(x,y,496,381);
     g.drawImage(document.getElementById('ink'),x,y,496,381);
     g.fillStyle='#324c47';g.font='20px Consolas';g.fillText('F'+f,x+8,y+24)
   }
   return a.toDataURL('image/jpeg',.94)
 })()`);
 put(z,'work/check/v'+i+'.jpg')
 }
}
