import sharp from 'sharp';
import { ensure, write, byte } from './base.mjs';
sharp.cache(false);
sharp.concurrency(2);
export { sharp };
export function raster(width,height,fill=null){
  const rgba=Buffer.alloc(width*height*4);
  if(fill)rgba.fill(Buffer.from(fill));
  return {width,height,rgba};
}
export function bitmap(img){
  const {width,height,rgba}=img;
  ensure(rgba?.length===width*height*4,'RGBA size mismatch');
  return sharp(rgba,{raw:{width,height,channels:4}});
}
export async function pixels(p){
  const {data,info}=await p.ensureAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  return {rgba:data,width:info.width,height:info.height};
}
export const read = p=>pixels(sharp(p,{failOn:'error'}));
export async function png(img){return bitmap(img).png({compressionLevel:6,adaptiveFiltering:true}).toBuffer();}
export async function save(file,img){return write(file,await png(img));}
export function cut(img,x,y,width,height){
  ensure(Number.isInteger(x)&&Number.isInteger(y)&&width>0&&height>0&&x>=0&&y>=0&&x+width<=img.width&&y+height<=img.height,'Crop outside frame');
  const out=raster(width,height);
  for(let r=0;r<height;r++){
    const i=4*((r+y)*img.width+x);
    out.rgba.set(img.rgba.subarray(i,i+width*4),r*width*4);
  }
  return out;
}
export function put(dest,img,x,y){
  ensure(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x+img.width<=dest.width&&y+img.height<=dest.height,'Blit outside canvas');
  const stride=img.width*4;
  for(let r=0;r<img.height;r++)dest.rgba.set(img.rgba.subarray(r*stride,r*stride+stride),4*((r+y)*dest.width+x));
}
export function flatten(img,bg){
  const out=raster(img.width,img.height), s=img.rgba, d=out.rgba;
  for(let i=0;i<s.length;i+=4){
    const w=s[i+3],iw=255-w;
    for(let c=0;c<3;c++)d[i+c]=byte((s[i+c]*w+bg[c]*iw)/255);
    d[i+3]=255;
  }
  return out;
}
export const resized=(img,w,h,nearest=false)=>pixels(bitmap(img).resize({width:w,height:h,fit:'fill',kernel:nearest?'nearest':'lanczos3'}));
export function cell(img,meta,i){
  ensure(i>=0&&i<meta.frameCount,'Invalid cell '+i);
  const {cellWidth:w,cellHeight:h,cols}=meta;
  return cut(img,i%cols*w,Math.floor(i/cols)*h,w,h);
}
export function diff(a,b){
  ensure(a.width===b.width&&a.height===b.height,'Different pixel grids');
  let delta=0,max=0,alpha=0,rgb=0,any=0,mass=0;
  const n=a.width*a.height;
  for(let i=0;i<a.rgba.length;i+=4){
    let nonzero=false;
    for(let c=0;c<3;c++){
      const d=Math.abs(a.rgba[i+c]-b.rgba[i+c]);delta+=d;if(d)nonzero=true;
    }
    const da=Math.abs(a.rgba[i+3]-b.rgba[i+3]);
    rgb+=+nonzero;alpha+=+(da>0);any+=+(nonzero||da>0);
    max=Math.max(max,da);mass+=da;
  }
  return {n,diffPx:any,diffRGB:rgb,diffA:alpha,maxA:max,maeA:+(mass/n).toFixed(5),maeRGB:+(delta/(3*n)).toFixed(5)};
}
export function alphaSummary(img,foot=null){
  let clear=0,solid=0,soft=0,energy=0,low=0,veryLow=0,under8=0,under32=0,underEnergy=0;
  const lastRow=foot==null?img.height:Math.ceil(foot+8);
  for(let i=3;i<img.rgba.length;i+=4){
    const a=img.rgba[i];energy+=a;
    if(a===255)solid++;else if(a===0)clear++;else soft++;
    low+=+(a>0&&a<=32);veryLow+=+(a>0&&a<=8);
    if(i>=4*img.width*lastRow){
      under8+=+(a>8);under32+=+(a>32);underEnergy+=a;
    }
  }
  return {clear,solid,soft,low,veryLow,energy,under8,under32,underEnergy};
}
export function svg(width,height,s){
  return Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">'+s+'</svg>');
}
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function text(x,y,label,size=18,color='#edf3f8',weight=400,anchor='start'){
  return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-family="Microsoft YaHei, Microsoft YaHei UI, Arial, sans-serif" fill="'+color+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+escape(label)+'</text>';
}
export function rect(x,y,w,h,fill,rx=0){
  return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+fill+'"/>';
}
export async function overlay(img,marks){
  return pixels(bitmap(img).composite([{input:svg(img.width,img.height,marks)}]));
}
export async function grid(items,{cols=4,w=300,h=225,label=30,gap=6,bg=[23,31,40,255],matte=[39,48,57],header='',footer=''}={}){
  const top=header?55:gap, rows=Math.ceil(items.length/cols);
  const sheet=raster(cols*(w+gap)+gap,rows*(h+gap+label)+top+(footer?45:0),bg);
  let marks=header?text(14,35,header,21,'#eaf1f6',600):'';
  for(let i=0;i<items.length;i++){
    const item=items[i], x=gap+i%cols*(w+gap), y=top+Math.floor(i/cols)*(h+gap+label);
    const img=typeof item.image==='function'?await item.image():item.image;
    const scale=Math.min(w/img.width,h/img.height);
    const cellW=Math.max(1,Math.round(img.width*scale)),cellH=Math.max(1,Math.round(img.height*scale));
    const sized=cellW===img.width&&cellH===img.height?img:await resized(img,cellW,cellH,!!item.nearest);
    const ox=x+Math.floor((w-cellW)/2),oy=y+Math.floor((h-cellH)/2);
    put(sheet,flatten(sized,item.matte||matte),ox,oy);
    if(item.marks)marks+=item.marks(ox,oy,scale);
    if(label)marks+=text(x+4,y+h+label-9,item.label,Math.min(16,label-9),item.color||'#bfd1de',500);
  }
  if(footer)marks+=text(14,sheet.height-16,footer,16,'#acbecd');
  return overlay(sheet,marks);
}
