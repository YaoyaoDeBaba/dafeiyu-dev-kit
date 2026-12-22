import I from './io.cjs';import verify from './reveal.cjs';import {uri,draw} from './board.mjs';
async function board(images){
 let c=Object.assign(document.createElement('canvas'),{width:1410,height:1200}),g=c.getContext('2d');
 for(let i=0;i<images.length;i++){
  let [f,url]=images[i],a=new Image;a.src=url;await a.decode();g.save();
  g.translate(i%3*470,Math.floor(i/3)*600);g.drawImage(a,360,180,470,600,0,0,470,600);
  g.translate(-360,-180);g.font='12px Consolas';g.fillStyle='#fff';
  for(let x=400;x<=780;x+=20){for(let y=200;y<780;y+=20){
    g.fillStyle=x%100===0||y%100===0?'#fff':'#ffffffaa';g.fillRect(x-.8,y-.8,1.6,1.6)
  }if(x%40===0){g.fillText(x,x-10,198);g.fillText(x,x-10,773)}}
  for(let y=200;y<780;y+=20){g.fillText(y,368,y+5);g.fillText(y,795,y+5)}
  g.font='bold 24px Consolas';g.fillStyle='#ffca7e';g.fillText('F'+f,401,233);g.restore()
 }
 return c.toDataURL().split(',')[1]
}
export default async({ev})=>{verify();for(let i of [0,6])await draw(ev,'work/test'+i+'.png',board,[I.held.slice(i,i+6).map(f=>[f,uri('validation/'+I.file(f))])])}
