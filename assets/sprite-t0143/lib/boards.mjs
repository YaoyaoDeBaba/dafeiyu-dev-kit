// Diagnostic overlays never enter exported frames.
import { grid, cut, flatten, overlay, raster, resized, put, rect, text } from './pixels.mjs';
import { pad, round, clamp } from './base.mjs';
const gold='#ffcc7a',mint='#6be5cf',steel='#adc3d2',white='#eff7fa';
const rule=(x,y,a,b,color,size=1.2,dash=false)=>
  '<path d="M'+x+' '+y+' L'+a+' '+b+'" stroke="'+color+'" stroke-width="'+size+'" fill="none" '+(dash?'stroke-dasharray="8,5"':'')+'/>';
const box=(x,y,w,h,color,width=1.3)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="none" stroke="'+color+'" stroke-width="'+width+'"/>';
const target=(x,y,color)=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="none" stroke="'+color+'" stroke-width="2"/>';

export async function alignmentBoard(cal,pick,reference){
  const img=raster(1440,790,[16,26,38,255]);
  const src=cal.source,a=cal.voted[0],p=cal.reference;
  const pose=cal.poses?.find(o=>o.index===a);
  const id=cal.type==='manual'?'手工标定':'自动标定';
  const im=await pick(a);
  let marks=text(34,47,id+'    /    整段共用一套坐标',26,white,600)
    +text(1406,46,src.width+' × '+src.height+'    ·    源帧 F'+pad(a)+'    /    '+cal.confidence,19,mint,500,'end');
  const show=async (pic,x,y,w,h)=>{
    const s=Math.min(w/pic.width,h/pic.height);
    const width=Math.round(pic.width*s),height=Math.round(pic.height*s);
    const left=x+Math.round((w-width)/2),top=y+Math.round((h-height)/2);
    put(img,flatten(await resized(pic,width,height),[37,50,64]),left,top);
    return {x:left,y:top,s};
  };
  if(reference){
    const b=await show(reference.image,28,118,370,450);
    marks+=text(30,95,'01    参考帧   /   '+round(p.heightPx,2)+' px',18,steel,500);
    for(const {rect:r} of cal.templates)marks+=box(b.x+r.x*b.s,b.y+r.y*b.s,r.w*b.s,r.h*b.s,gold);
    marks+=rule(b.x+p.axis*b.s,b.y,b.x+p.axis*b.s,b.y+p.sole*b.s,mint,1.2,true)
      +rule(b.x,b.y+p.sole*b.s,b.x+p.width*b.s,b.y+p.sole*b.s,mint);
    marks+=text(30,602,cal.templates.length+' 处自动模板    ·    轮廓 IoU '+pose.sil.iou,16,steel);
  }
  const v=await show(im,426,118,660,495);
  const U=x=>v.x+x*v.s,V=y=>v.y+y*v.s;
  marks+=text(426,95,'02    整幅原片坐标   /   固定人中轴与支撑面',18,steel,500)
    +rule(U(src.x),V(0),U(src.x),V(src.height),mint,1.4,true)
    +rule(U(0),V(src.y),U(src.width),V(src.y),mint)
    +rule(U(0),V(src.top),U(src.width),V(src.top),mint,1.1,true)
    +target(U(src.x),V(src.y),white);
  if(pose){
    for(let i=0;i<pose.hits.length;i++){
      const t=pose.hits[i],s=cal.templates[i].rect.w*pose.feature.scale*v.s;
      marks+=box(U(t.x)-s/2,V(t.y)-s/2,s,s,pose.robust.used.includes(t.zone)?gold:'#f16f79');
    }
    const edge=Math.min(im.width,im.height,Math.max(32,Math.round(src.heightPx*.26)));
    const cx=clamp(Math.round(src.x-edge/2),0,im.width-edge);
    const cy=clamp(Math.round(pose.observation.face.y-edge*.68),0,im.height-edge);
    const face=await show(cut(im,cx,cy,edge,edge),1118,118,294,294);
    const line=x=>face.x+(x-cx)*face.s;
    marks+=text(1118,95,'03    面部局部校验',18,steel,500)
      +rule(line(src.x),118,line(src.x),412,mint,1.7)
      +rule(line(pose.observation.face.x),118,line(pose.observation.face.x),412,gold,1.2,true)
      +text(1118,448,'局部模板 X  '+round(pose.observation.face.x,2),17,gold)
      +text(1118,480,'最终投票 X  '+round(src.x,2),17,mint)
      +text(1118,524,'候选 '+cal.poses.length+' 帧   /   参与 '+cal.voted.length+' 帧',16,white)
      +text(1118,555,'帧号   '+cal.voted.join('  '),15,steel)
      +text(1118,590,'特征间距推算 '+cal.spread.featureHeight.median+' px',15,steel);
  }else{
    marks+=text(30,118,'使用已确认的原片坐标',18,steel);
  }
  marks+=rect(28,650,1384,110,'#203549',9);
  const pairs=[['人中 X',src.x],['脚底 Y',src.y],['头顶 Y',src.top],['标准身高',src.heightPx+' px'],['输出身高',cal.target.heightPx+' px'],['缩放率',cal.target.percent+'%']];
  pairs.forEach(([label,val],k)=>{
    const left=55+228*k;
    marks+=text(left,688,label,16,steel)+text(left,732,val,25,white,600);
  });
  return overlay(img,marks);
}

export async function coordinateBoard(im,layout,cal){
  const {cellWidth:w,cellHeight:h,anchorX,anchorY}=layout;
  const x=anchorX*w,y=(1-anchorY)*h;
  const panel=await overlay(flatten(im,[43,54,66]),rule(x,0,x,h,mint,1.4,true)+rule(0,y,w,y,mint)+target(x,y,white));
  const img=raster(1120,675,[16,26,38,255]);
  const side=Math.min(590/w,508/h),W=Math.round(w*side),H=Math.round(h*side);
  const left=28+Math.floor((590-W)/2),top=107+Math.floor((508-H)/2);
  put(img,await resized(panel,W,H),left,top);
  let marks=text(28,52,'坐标回读   /   统一裁剪与分格',26,white,600)+text(1090,52,'Y 锚点从下边缘起算',17,mint,500,'end');
  marks+=box(left,top,W,H,'#5e7487');
  const c=layout.crop;
  const rows=[
    ['原片人中 × 脚底',cal.source.x+' , '+cal.source.y],
    ['公共裁剪框   x  y  w  h',[c.x,c.y,c.w,c.h].join('  ')],
    ['裁剪后坐标',round(cal.source.x-c.x,3)+' , '+round(cal.source.y-c.y,3)],
    ['输出格像素   左上为原点',round(x,3)+' , '+round(y,3)],
    ['编辑器锚点   左下为原点',anchorX.toFixed(2)+' , '+anchorY.toFixed(2)],
    ['输出格尺寸 / 行优先',w+' × '+h+'    /    '+layout.cols+' 列 '+layout.rows+' 行']
  ];
  rows.forEach(([label,value],i)=>{const t=133+i*83;
    marks+=text(674,t,label,16,steel)+text(674,t+32,value,23,i===4?mint:white,500);
  });
  return overlay(img,marks);
}
