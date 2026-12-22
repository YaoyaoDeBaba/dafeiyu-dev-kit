const {W,H,fs,ff,frame,json,write,pad,png}=require('./source.cjs');
const motion=json('work/motion.json'),keys=[0,...motion.filter(v=>v.f<96&&(v.change>3.2||v.outline>.012||v.detail>.04)).map(v=>v.f)];
const cues=json('rig/attack-source.json').events;
const production=Array.from({length:96},(_,f)=>({f,pose:keys.findLast(n=>n<=f),...cues[f]}));
write('work/exposure.json',{keys,production});
if(require.main===module){
console.log(keys.length,keys.join(','));
const labels='0123456789F',font=['75557','13117','71747','71717','55711','74717','74757','71111','75757','75717','74744'];
const w=556,h=417,S=w*3;
for(let page=0;page<Math.ceil(keys.length/9);page++){
 const result=Buffer.alloc(S*h*3*3);
 let text=(x,y,t,k=1)=>{for(let [i,z]of t.split('').entries()){let p=font[labels.indexOf(z)];if(!p)continue; for(let v=0;v<5*k;v++)for(let u=0;u<3*k;u++)if(p[~~(v/k)]&(4>>~~(u/k)))result.fill(238,3*(x+i*4*k+u+(v+y)*S),3*(x+i*4*k+u+(v+y)*S+1))}}
 for(let [j,f]of keys.slice(page*9,page*9+9).entries()){
  let p=frame(f),sx=j%3*w,sy=(j/3|0)*h;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   let k=4*(y*2*W+x*2),i=3*((y+sy)*S+x+sx),t=x%50*y%50===0?.29:(x%25*y%25===0&&(x+y)%3===0?.17:0);
   for(let c=0;c<3;c++)result[i+c]=(x===w-1||y===h-1)?0:(p[k+c]+p[k+4+c]+p[k+W*4+c]+p[k+W*4+4+c])*.25*(1-t)+t*(c===0?100:255);
  }
  text(sx+8,sy+9,pad(f),3);for(let y=50;y<h;y+=50){text(sx+79,sy+y-3,String(2*y),2);text(sx+476,sy+y-3,String(2*y),2)}
  for(let x=100;x<550;x+=50){text(sx+x-10,sy+8,String(2*x),2);text(sx+x-10,sy+h-14,String(2*x),2)}
 }
 ff(['-pix_fmt','rgb24','-s',S+'x'+h*3,'-f','rawvideo','-i','-','-frames:v','1','-q:v','2','work/check/g'+page+'.jpg'],{input:result})
}
}
