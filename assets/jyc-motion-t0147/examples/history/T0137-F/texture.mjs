import I from '../tools/io.cjs';
export default async function({ev}){
const d='T0137-F/',files=['run/frames/F57.webp','attack/frames/F70.webp','attack/stage/F70.webp','run/rig/atlas/F65.webp','attack/rig/atlas/F64.webp'];
const out={};
for(const file of files){
 const u='data:image/webp;base64,'+I.fs.readFileSync(d+file).toString('base64');
 out[file]=await ev('('+async function(src){
  const img=new Image(); img.src=src; await img.decode();
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');if(!gl)return {available:false};
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  const e=gl.getError();gl.deleteTexture(t);return {available:true,width:img.width,height:img.height,error:e}
 }+')("'+u+'")');
}
I.write(d+'textures.json',out);console.log(out)
}
