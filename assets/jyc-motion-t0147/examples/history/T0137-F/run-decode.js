async function readStraight(url){
 const img=new Image();img.src=url;await img.decode();
 if(!globalThis.ImageDecoder)return img;
 let decoder,frame;
 try{
  const bin=Uint8Array.from(atob(url.split(',')[1]),s=>s.charCodeAt(0));
  decoder=new ImageDecoder({type:'image/webp',data:bin});
  frame=(await decoder.decode()).image;
  if(!['BGRA','RGBA'].includes(frame.format))return img;
  const bytes=new Uint8ClampedArray(frame.allocationSize());await frame.copyTo(bytes);
  if(frame.format==='BGRA')for(let i=0;i<bytes.length;i+=4){let t=bytes[i];bytes[i]=bytes[i+2];bytes[i+2]=t}
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  c.getContext('2d',{willReadFrequently:true}).putImageData(new ImageData(bytes,c.width,c.height),0,0);return c
 }catch{return img}finally{frame?.close();decoder?.close()}
}
