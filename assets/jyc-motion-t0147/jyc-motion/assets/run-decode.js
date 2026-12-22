// Use the straight decoder when available. The native image path is the
// fallback. Do not decode every page twice or iterate base64 via callbacks.
async function readStraight(url){
 const native=async()=>{const img=new Image();img.src=url;await img.decode();return img};
 if(!globalThis.ImageDecoder||!url.startsWith('data:image/webp;base64,'))return native();
 let decoder,frame;
 try{
  const encoded=url.slice(url.indexOf(',')+1);
  let bin;
  if(typeof Uint8Array.fromBase64==='function')bin=Uint8Array.fromBase64(encoded);
  else {const ascii=atob(encoded);bin=new Uint8Array(ascii.length);for(let j=0;j<bin.length;j++)bin[j]=ascii.charCodeAt(j)}
  decoder=new ImageDecoder({type:'image/webp',data:bin});
  frame=(await decoder.decode()).image;
  if(!['BGRA','RGBA'].includes(frame.format))return native();
  const bytes=new Uint8ClampedArray(frame.allocationSize());await frame.copyTo(bytes);
  if(frame.format==='BGRA')for(let i=0;i<bytes.length;i+=4){let t=bytes[i];bytes[i]=bytes[i+2];bytes[i+2]=t}
  const c=document.createElement('canvas');c.width=frame.displayWidth;c.height=frame.displayHeight;
  c.getContext('2d',{willReadFrequently:true}).putImageData(new ImageData(bytes,c.width,c.height),0,0);return c
 }catch{return native()}finally{frame?.close();decoder?.close()}
}
