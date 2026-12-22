// Localized review of the frozen core test, without changing the score.
import C from './core.cjs';
import L from './layers.cjs';
const {p,json,write,fs,assert}=C;
function paint(){
 const make=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true})};
 const im=async url=>{const a=new Image();a.src=url;await a.decode();return a};
 const board=make(1194,1700),W=362,H=235;
 const label=(s,x,y,sz,color,bold=false)=>{board.fillStyle=color;board.font=(bold?'600 ':'400 ')+sz+'px "Microsoft YaHei",sans-serif';board.textBaseline='middle';board.fillText(s,x,y)};
 const red='#c53c33',dk='#113432',teal='#107e84';
 board.fillStyle='#f6f4ef';board.fillRect(0,0,1194,1700);
 label('逐帧复核    /    分区差异',32,51,34,dk,true);
 label('■ 原片实、成品空',604,53,22,red);label('■ 成品实、原片空',864,53,22,teal);
 for(let [j,s]of ['原片','成品','5 × 5 核心差异'].entries())label(s,32+384*j,110,23,dk,true);
 async function row(j,info,bounds,thr,urls){
   const [x,y,w,h]=info.rect,y0=139+303*j;
   const [src,paper,matte]=await Promise.all(urls.map(im)),a=make(w+4,h+4),b=make(w+4,h+4);
   a.drawImage(src,2-x,2-y);b.drawImage(matte,2+bounds[0]-x,2+bounds[1]-y);
   const u=a.getImageData(0,0,w+4,h+4).data,v=b.getImageData(0,0,w+4,h+4).data;
   const R=new Uint8Array((w+4)*(h+4)),S=R.slice(),bg=make(w,h),mapped=bg.createImageData(w,h);
   for(let i=0;i<R.length;i++){
     const k=4*i;
     R[i]=+(u[k+3]===255&&u[k+1]-Math.max(u[k],u[k+2])<=thr);
     S[i]=+(v[k+3]>=128)
   }
   let negative=0,positive=0;
   const core=(mask,i)=>{for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++)if(!mask[i+j*(w+4)+k])return false;return true};
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     let i=(y+2)*(w+4)+x+2,k=4*(y*w+x);
     let c=S[i]?[88,102,98]:[225,227,220];
     if(!S[i]&&core(R,i)){c=[219,59,38];negative++}
     if(!R[i]&&core(S,i)){c=[0,166,170];positive++}
     mapped.data.set([...c,255],k)
   }
   bg.putImageData(mapped,0,0);
   board.drawImage(src,x,y,w,h,32,y0,W,H);board.drawImage(paper,x-bounds[0],y-bounds[1],w,h,416,y0,W,H);
   board.imageSmoothingEnabled=false;board.drawImage(bg.canvas,800,y0,W,H);board.imageSmoothingEnabled=true;
   label(info.label,32,y0+H+28,22,red,true);label(info.title,211,y0+H+28,22,dk);
   label('红 '+negative+' px',802,y0+H+28,20,red);label('青 '+positive+' px',986,y0+H+28,20,teal);
   return {negative,positive}
 }
 label('框内统计含投影、半透明发丝与刀焰。末行对照原片下一周期，未参加播放。',32,1671,21,dk);
 return {row,save:()=>board.canvas.toDataURL('image/png').split(',')[1]}
}
export default async function({ev}){
 const [a,b]=process.argv.slice(3),ctx=L.get(a,b),job=json(C.full('checks/'+a+'/crops.json'));
 assert(job.count===ctx.cfg.frames&&job.action===a&&job.start===ctx.cfg.start&&job.rows.length===5);
 await ev('window.reviewBoard=('+paint+')();true');
 const data=file=>'data:image/png;base64,'+fs.readFileSync(file).toString('base64');
 const results=[];
 for(let [j,r]of job.rows.entries()){
   const [x,y,w,h]=r.rect,[l,t,u,d]=ctx.cfg.bounds;
   assert(x>=l&&y>=t&&w>0&&h>0&&x+w<=u&&y+h<=d&&r.f<=job.count&&Number.isInteger(r.f)&&r.f>=0);
   const name=L.pad(r.f)+'.png',urls=[p.join(ctx.input,'src',name),p.join(ctx.output,'work/render',name),p.join(ctx.output,'work/matte',name)].map(data);
   results.push(await ev('reviewBoard.row(...'+JSON.stringify([j,r,ctx.cfg.bounds,ctx.cfg.maskGreen??6,urls])+')'));
 }
 const length=await ev('window.chart=reviewBoard.save();window.chart.length'),chunks=[];
 for(let s=0;s<length;s+=524288)chunks.push(await ev('chart.slice('+s+','+(s+524288)+')'));
 write(p.join(ctx.dir,'regions.png'),Buffer.from(chunks.join(''),'base64'));
 write(p.join(ctx.dir,'regions.json'),{job,results});console.log(results)
}
