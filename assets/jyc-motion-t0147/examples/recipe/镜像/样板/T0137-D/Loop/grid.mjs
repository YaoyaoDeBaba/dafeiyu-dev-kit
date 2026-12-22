import I from '../../tools/io.cjs';
import {uri} from '../../tools/board.mjs';
const D='T0137-D/Loop/';
export default async function({ev}){
 const [set='keys',ids='all',cols='5',xx='190',yy='72',ww='800',hh='692',scale='.34',grid='0',tag='board']=process.argv.slice(3),plan=I.read(D+'data/plan.json');
 const fs=ids==='all'?plan.keys:ids==='full'?Array.from({length:19},(_,i)=>57+i):ids.split(',').map(Number),[N,x,y,w,h,t,m]=[cols,xx,yy,ww,hh,scale,grid].map(Number),cw=Math.floor(w*t),ch=Math.floor(h*t);
 await ev('window.c=document.createElement("canvas");c.width='+cw*N+';c.height='+(ch+22)*Math.ceil(fs.length/N)+';window.g=c.getContext("2d");g.fillStyle="#16222b";g.fillRect(0,0,c.width,c.height);true');
 for(const [i,f] of fs.entries()){
   const p=D+set+'/'+I.file(f);
   const u=uri(p);
   await ev('(async()=>{const a=new Image();a.src='+JSON.stringify(u)+';await a.decode();('+function(X,Y,f,x,y,w,h,cw,ch,m,a,orig){
     g.fillStyle="#91a4a4";g.fillRect(X,Y,cw,ch);g.drawImage(a,x-(orig?0:190),y-(orig?0:72),w,h,X,Y,cw,ch);
     if(m){
       for(let j=0;j<h;j+=m)for(let i=0;i<w;i+=m){
         g.fillStyle='#fc7adb';g.fillRect(X+i*cw/w-1,Y+j*ch/h-1,2,2);
         if(i*j===0){g.font='11px monospace';g.fillStyle='white';g.fillText(i?x+i:y+j,X+i*cw/w,Y+j*ch/h+13)}
       }
     }
     g.font="bold 14px monospace";g.fillStyle=orig?'#fec37a':'#8cf2d6';g.fillText('F'+f,X+7,Y+ch+16);
   }+')('+[i%N*cw,Math.floor(i/N)*(ch+22),f,x,y,w,h,cw,ch,m,'a',set==='data'||set==='ref'].join(',')+');return true})()')
 }
 I.fs.mkdirSync(D+'inspect',{recursive:true});
 I.fs.writeFileSync(D+'inspect/'+tag+'.jpg',Buffer.from(await ev('c.toDataURL("image/jpeg",.95).split(",")[1]'),'base64'))
}
