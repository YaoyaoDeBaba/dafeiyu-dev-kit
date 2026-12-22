import I from './io.cjs';
const {fs}=I;
export function uri(path){return 'data:image/png;base64,'+fs.readFileSync(path).toString('base64')}
export async function draw(ev,path,fn,params,ext='png'){
 const bytes=await ev('('+fn+')(...'+JSON.stringify(params)+')');fs.writeFileSync(path,Buffer.from(bytes,'base64'))
}
export async function grid(urls){
 const c=document.createElement('canvas'),ctx=c.getContext('2d');c.width=1200;c.height=880;
 for(let k=0;k<urls.length;k++){
   const img=new Image;img.src=urls[k];await img.decode();
   let x=k%4*300,y=Math.floor(k/4)*440;ctx.drawImage(img,552,298,150,110,x,y,300,220);ctx.drawImage(img,450,350,300,220,x,y+220,300,220);
   ctx.font='11px Consolas';ctx.fillStyle='#fff';
   for(let i=560;i<702;i+=10){ctx.fillText(i,x+(i-552)*2-7,y+11);
    for(let j=310;j<408;j+=10)ctx.fillRect(x+(i-552)*2,y+(j-298)*2,1.6,1.6)}
   for(let j=310;j<408;j+=10)ctx.fillText(j,x,y+(j-298)*2+3);
   for(let i=460;i<750;i+=20){ctx.fillText(i,x+i-450-7,y+230);
    for(let j=370;j<570;j+=20)ctx.fillRect(x+i-450,y+220+j-350,1.5,1.5)}
 }
 return c.toDataURL().split(',')[1]
}
export default async({ev})=>draw(ev,'work/guide.png',grid,[I.keys.map(f=>uri('stage0/'+I.file(f)))])
