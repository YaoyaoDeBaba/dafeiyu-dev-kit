const {W,H,N,frame,ff,json,pad}=require('./source.cjs');
const cases=[
[22,446,282],[22,558,335],[24,528,330],[46,547,320],[54,522,325],[78,519,305],
[0,565,667],[58,340,668],[62,455,654],[65,456,661],[70,601,502],[73,605,513],
[58,453,393],[12,479,260],[36,604,396],[44,455,323],[53,550,616],[52,427,566],
[10,556,410],[70,650,416],[24,364,671],[38,370,-90],[14,512,-90],[45,502,50]
];
const w=160,h=127,n=3,canvas=Buffer.alloc(w*2*n*h*Math.ceil(cases.length/n)*3);
for(let [i,[f,ox,oy]]of cases.entries()){
 const p=frame(f),r=ff(['-i','work/matte/'+pad(f)+'.png','-pix_fmt','rgba','-f','rawvideo','-']);
 let xx=(i%n)*2*w,yy=(i/n|0)*h;
 function is(j){return p[j+1]-Math.max(p[j],p[j+2])<=6}
 for(let t=0;t<h;t++)for(let s=0;s<w;s++){
   let x=s+ox,y=t+oy,k=4*(x+y*W),q=4*(x+64+(y+102)*1240),j=3*((yy+t)*n*2*w+xx+s);
   let a=r[q+3]/255,lost=a<.5&&is(k);if(lost)for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++)lost=lost&&is(k+4*(v*W+u));
   for(let b=0;b<3;b++){canvas[j+b]=lost?(b===1?0:255):p[k+b];canvas[j+3*w+b]=Math.round(a*r[q+b]+(1-a)*[238,235,227][b])}
 }
}
ff(['-f','rawvideo','-pix_fmt','rgb24','-video_size',2*w*n+'x'+(canvas.length/(2*w*n*3)),'-i','-','-frames:v','1','-vf','scale=1440:-2','work/check/lost.png'],{input:canvas})
