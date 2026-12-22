// Actionable crops for the highest ranked *distinct* dynamic cues.
// Third panel is an uncompensated pixel difference for orientation only.
function review({R,seq},report){
 const w=1220,row=234,events=[],ranked=report.tracked.worst;
 for(let [type,title,units]of [['gap','露底候选','px²'],['areaChange','分件面积变化','%'],['materialLoss','分件内部变化','px²'],['centroid','中心位置偏差','px']]){
   for(const hit of ranked[type]||[]){
     if(!events.some(e=>e.f===hit.f&&e.id===hit.id)){
       events.push({...hit,type,title,units});break
     }
   }
 }
 if(!events.length)return null;
 const board=R.make(w,136+row*events.length),g=R.ctx(board);
 const text=(t,x,y,size=17,color='#e6eee9')=>{g.fillStyle=color;g.font='500 '+size+'px "Microsoft YaHei UI"';g.fillText(t,x,y)};
 g.fillStyle='#102129';g.fillRect(0,0,w,board.height);
 text('补间复核     /     相邻采样',26,40,25,'#85e7c3');
 text('按部位定位的变化候选，需结合遮挡与动作判断',645,36,18);
 text('前一时刻',28,79);text('当前时刻',420,79);text('同屏差分     红减   青增   灰为颜色变化',812,79);
 for(const [k,e]of events.entries()){
   const state=seq.frame(e.from),p=state.layers.find(x=>x.id===e.id),a=state.b[p.from],b=state.b[p.to]||a;
   const x=e.before?(e.before[0]+e.before[2])/2:(a[0]+b[0])/2,y=e.before?(e.before[1]+e.before[3])/2:(a[1]+b[1])/2;
   const l=Math.max(0,Math.min(R.W-188,Math.round(x)-94)),t=Math.max(0,Math.min(R.H-89,Math.round(y)-44)),Y=133+row*k;
   const label=R.actor.parts[e.id].label,reading=e.units==='%'?(e.value*100).toFixed(1):e.value;
   text(label+'    '+e.title+'   '+reading+' '+e.units,26,Y-12,17,'#f9d696');
   text('F'+e.from+'   →   F'+e.f,420,Y-12,17,'#92dabf');
   text('左上角   '+l+', '+t+'     /     2×',812,Y-12,16,'#bfd1d9');
   g.imageSmoothingEnabled=false;
   function place(c,n,sourceX=l,sourceY=t){
     let X=26+392*n;g.fillStyle='#dfe6e4';g.fillRect(X,Y,376,178);g.drawImage(c,sourceX,sourceY,188,89,X,Y,376,178)
   }
   const surface=R.ctx(R.surface),sample=()=>surface.getImageData(l,t,188,89).data;
   let prev=sample();place(R.surface,0);seq.frame(e.f);const next=sample();place(R.surface,1);
   const delta=R.make(188,89),pp=R.ctx(delta),d=pp.createImageData(188,89);
   for(let i=0;i<prev.length;i+=4){
     const u=prev[i+3],v=next[i+3],m=32+Math.min(155,Math.max(...[0,1,2].map(c=>Math.abs(prev[i+c]*u-next[i+c]*v)/175)));
     d.data.set(v-u>40?[56,206,211,255]:u-v>40?[255,106,81,255]:[m,m+7,m+12,255],i)
   }
   pp.putImageData(d,0,0);place(delta,2,0,0);
 }
 text('数值按骨骼投影后计算。右栏只显示屏幕变化，正常移动也会产生颜色。',26,board.height-15,16,'#b6ccd4');
 return R.snap(board)
}
