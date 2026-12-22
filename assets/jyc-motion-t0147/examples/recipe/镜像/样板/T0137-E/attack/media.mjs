// Contact sheets and the phone edit use the exact captures from the offline player.
// Never decode the reference for the performance pane.
import {put,D} from './open.mjs';
import I from '../../tools/io.cjs';
function artwork(){
 const dark='#18332f',muted='#62736a',red='#ae3d28',paper='#f6f3ea',frost='#fffaf1',gold='#f3c68c',rose='#ff8f64';
 function mk(w,h,c){
   const g=Object.assign(document.createElement('canvas'),{width:w,height:h}).getContext('2d');
   g.fillStyle=c;g.fillRect(0,0,w,h);g.imageSmoothingQuality='high';return g
 }
 const label=(g,t,x,y,s,c=dark,align='left',font='Microsoft YaHei',weight=500)=>{
   g.textBaseline='middle';g.textAlign=align;g.fillStyle=c;g.font=weight+' '+s+'px "'+font+'","Microsoft YaHei",sans-serif';g.fillText(t,x,y)
 };
 function rect(g,x,y,w,h,r,c){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill()}
 const badge=(g,t,x,y,w=100,h=42,bg=dark,fg=frost)=>{
     rect(g,x,y,w,h,7,bg);label(g,t,x+w/2,y+h/2+1,Math.round(h*.55),fg,'center','Microsoft YaHei',600)
 };
 const frame=i=>'F'+String(i).padStart(2,'0');
 const beats=[10,24,46,58,70,82],hits=[24,46,58,70];
 const caption=f=>shotName(f);
 const keys=[
   [24,'一击  纵斩'],[46,'二击  劈斩'],[58,'三击  反扫'],[70,'四击  低扫']
 ];
 const detail=[
   [10,'换右手',342,256,290,170],
   [22,'下颌与领口',446,230,261,214],
   [46,'腕甲与刀柄',507,416,330,210],
   [64,'衣摆与双足',318,550,436,238],
   [70,'膝部与低扫',473,510,301,220],
   [82,'换回左手',445,350,301,184]
 ];
 const seam=[[94,'收势'],[95,'末帧'],[0,'起势'],[1,'起势停顿']];
 const keep=new Set([...keys,...detail,...seam].map(x=>x[0]));
 const data={};
 function gate(g,i,ref,x,y,w,h,r=0,crop=null){
   g.save();
   g.beginPath();g.roundRect(x,y,w,h,r);g.clip();
   if(crop){
     const [u,v,cw,ch]=crop;
     g.drawImage(i,u+(ref?0:64),v+(ref?0:102),cw,ch,x,y,w,h)
   }else if(ref){
     // The comparison always preserves the original 1112 x 834 frame boundary.
     g.fillStyle='#152d28';g.fillRect(x,y,w,h);
     g.drawImage(i,x+64*w/1240,y+102*h/952,w*1112/1240,h*834/952)
   }else g.drawImage(i,x,y,w,h);
   g.restore()
 }
 const get=async url=>{let i=new Image();i.src=url;await i.decode();return i};
 function stamp(g,x,y,r=1){
   g.save();g.translate(x,y);g.scale(r,r);
   rect(g,0,0,46,52,7,'#b53e2b');g.fillStyle='#fff3df';
   for(let x of ['M7 39Q25 36 33 18Q37 33 12 43Z','M6 33Q21 27 27 6L35 11Q26 29 6 33','M10 26L9 20 20 13Z']){
     g.fill(new Path2D(x))
   }
   g.beginPath();g.arc(36,38,2.5,0,7);g.fill();g.restore()
 }
 function portrait(f,ref,img,slow){
    const g=mk(864,1536,dark);
    stamp(g,29,25,.98);label(g,'姜月初',92,51,49,frost,'left','KaiTi',700);
    label(g,'持械四连击',270,52,29,'#cbd8cc');
    label(g,slow?'慢放  ¼×':'原速  1×',834,52,30,gold,'right','Microsoft YaHei',600);
    gate(g,ref,true,0,101,864,663);
    label(g,'原片',45,137,25,'#e7ecdf','left','Microsoft YaHei',600);
    label(g,caption(f),819,138,25,hits.includes(f)?rose:'#dbe7db','right','Microsoft YaHei',600);
    for(let i=0;i<96;i++){
       const active=f===i,hit=hits.includes(i),t=active?33:hit?28:beats.includes(i)?21:13;
       rect(g,36+i*7.17,798-t/2,active?6:4.3,t,2,active?frost:hit?rose:i<f?'#b1ccbd':'#526c63');
    }
    label(g,frame(f),822,798,32,gold,'right','Consolas',700);
    gate(g,img,false,0,833,864,663);
    badge(g,'骨骼动画',30,856,142,48,'#19342eeb');
    label(g,(f<10||f>=82?'左手':'右手')+'持刀',829,881,25,dark,'right','Microsoft YaHei',600);
    label(g,'24 fps    /    4.00 s',30,1516,19,'#d4dbcc','left','Consolas',500);
    label(g,'命中    24    ·    46    ·    58    ·    70',834,1517,18,'#d4dbcc','right');
    return g.canvas.toDataURL('image/jpeg',.991)
 }
 async function capture(f,u,v,only=false){
    const [a,b]=await Promise.all([get(u),get(v)]);
    if(keep.has(f))data[f]={ref:a,out:b};
    if(only)return true;
    return [portrait(f,a,b,false),portrait(f,a,b,true)]
 }
 function board(k){
   const local=k==='detail',closing=k==='seam',list=closing?seam:local?detail:keys;
   const w=1400,pad=38,gap=18,col=(w-2*pad-gap)/2,margin=52;
   const boxes=list.map(([f,m,x,y,a,b])=>local?[x,y,a,b]:closing?[218,42,707,762]:null);
   let heights=boxes.map(a=>Math.round(col*(a?a[3]/a[2]:952/1240)));
   const h=172+heights.reduce((m,v)=>m+v+margin+gap,0)+64;
   const g=mk(w,h,paper);
   stamp(g,pad,33,1.22);label(g,'姜月初',118,65,61,dark,'left','KaiTi',700);
   label(g,'持械四连击',332,68,34,red,'left','Microsoft YaHei',600);
   label(g,local?'结构细节':closing?'循环接缝':'四次命中',w-pad,65,38,dark,'right','Microsoft YaHei',600);
   rect(g,pad,116,w-2*pad,2,0,'#d3dacf');
   label(g,'原片',pad+col*.5,154,31,dark,'center','Microsoft YaHei',600);
   label(g,'骨骼动画',w-pad-col*.5,154,31,dark,'center','Microsoft YaHei',600);
   let y=178;
   for(let [i,[f,m]]of list.entries()){
     const height=heights[i];
     const x1=pad,x2=pad+col+gap;
     const [a,b]=[data[f].ref,data[f].out];
     const note=frame(f)+'   /   '+m;
     const len=note.length*27+36;
     rect(g,pad,y+25,w-2*pad,1,0,'#d3dacf');
     rect(g,(w-len)/2,y+1,len,46,12,paper);label(g,note,w/2,y+25,26,red,'center','Microsoft YaHei',650);
     y+=margin;
     gate(g,a,true,x1,y,col,height,12,boxes[i]);gate(g,b,false,x2,y,col,height,12,boxes[i]);
     y+=height+gap
   }
   const lines={main:'同尺度对照   ·   刀光沿用骨架原版，镜头外补出刀尖',detail:'局部等比放大   ·   保留原片挥刀时的动态模糊',seam:'F95 接回 F00   ·   末帧发梢继续回摆，双脚保持着地'};
   label(g,lines[k],w/2,y+23,25,muted,'center');
   return g.canvas.toDataURL('image/png')
 }
 return {capture,board,keep:[...keep]}
}
export default async function(api){
 const {ev}=api;
 for(let p of ['normal','slow'])I.fs.mkdirSync(D+'work/'+p,{recursive:true});
 const uri=(f,k)=>'data:image/png;base64,'+I.fs.readFileSync(D+'work/'+k+'/'+I.file(f)).toString('base64');
 await ev(I.fs.readFileSync(D+'stage.js','utf8')+'\nwindow.art=('+artwork.toString()+')();true');
 const boards=process.argv.includes('--boards');
 const part=process.argv.find(arg=>arg.startsWith('--half='));
 const ids=boards?await ev('art.keep'):Array.from({length:part?48:96},(_,i)=>i+(part==='--half=2'?48:0));
 for(let i of ids){
   const a=await ev('art.capture('+i+',"'+uri(i,'ref')+'","'+uri(i,'render')+'",'+boards+')');
   if(boards)continue;
   const [normal,slow]=a;
   put(normal,'work/normal/'+I.file(i,'jpg'));put(slow,'work/slow/'+I.file(i,'jpg'));
 }
 if(!boards)return;
 for(let k of ['main','detail','seam']){
   const n=await ev('window.exportURL=art.board("'+k+'");exportURL.length');
   let image='';
   for(let i=0;i<n;i+=524288)image+=await ev('exportURL.slice('+i+','+(i+524288)+')');
   put(image,(k==='main'?'compare':k)+'.png');console.log(k,image.length)
 }
}

