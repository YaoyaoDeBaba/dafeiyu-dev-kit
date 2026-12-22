const fs=require('node:fs'),cp=require('node:child_process'),z=require('node:zlib');
function load(f){return cp.execFileSync('ffmpeg',['-v','error','-i',f,'-f','rawvideo','-pix_fmt','rgba','-'],{windowsHide:true,maxBuffer:40e6})}
function png(file,w,h,data){
 const u=i=>{const b=Buffer.alloc(4);b.writeUInt32BE(i>>>0);return b};
 const chunk=(name,b)=>{let ab=Buffer.concat([Buffer.from(name),b]);return Buffer.concat([u(b.length),ab,u(z.crc32(ab))])};
 const out=Buffer.alloc(h*(4*w+1));
 for(let y=0;y<h;y++){let j=y*(4*w+1),s=y*w*4;
   out[j++]=1;for(let x=0;x<4*w;x++)out[j+x]=data[s+x]-(x<4?0:data[s+x-4])
 }
 fs.writeFileSync(file,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([u(w),u(h),Buffer.from([8,6,0,0,0])])),chunk('IDAT',z.deflateSync(out,{level:6})),chunk('IEND',Buffer.alloc(0))]));
}
module.exports={load,png};
