// Eight controls ONLY. Fit a 24px soft-tissue lattice by bounded contour-to-contour displacements.
// Inverse nearest-neighbour pass helps at the leading edge of the shin. Never move the skeleton.
const {read,write,load,file,keys,W,H}=require('./io.cjs'),M=require('../src/metric.js'),engine=require('../src/actor.js');
const D=read('rig/runner.json'),atlas=load('rig/atlas.png'),N=W*H;
if(D.score.map(x=>x.f).join()!=keys.join())throw Error('Do not fit evaluation poses');
function raster(r,s){
 const {pos:p,indices:id}=s,out=new Uint8Array(N);
 for(let h=0;h<id.length;h+=3){
  const i=id[h]*2,j=id[h+1]*2,k=id[h+2]*2;if(s.opacity[i/2]<.5)continue;
  const x=p[i],y=p[i+1],u=p[j]-x,v=p[j+1]-y,m=p[k]-x,n=p[k+1]-y,det=u*n-v*m;
  const a=r.uv[i]*1024,b=r.uv[i+1]*1024,c=r.uv[j]*1024-a,d=r.uv[j+1]*1024-b,e=r.uv[k]*1024-a,g=r.uv[k+1]*1024-b;
  for(let Y=Math.floor(y+Math.min(0,v,n));Y<=y+Math.max(0,v,n);Y++)
  for(let X=Math.floor(x+Math.min(0,u,m));X<=x+Math.max(0,u,m);X++){
   let A=((X+.5-x)*n-(Y+.5-y)*m)/det,B=((Y+.5-y)*u-(X+.5-x)*v)/det;
   if(A<0||B<0||A+B>1)continue;
   if(atlas[4*(Math.floor(a+A*c+B*e)+1024*Math.floor(b+A*d+B*g))+3]>=128)out[Y*W+X]=1
  }
 }
 return out
}
function contour(map){
 let pts=[],bins=new Map();
 for(let i=W;i<N-W;i++)if(map[i]&&!(map[i+1]&&map[i-1]&&map[i+W]&&map[i-W])){
  let x=i%W,y=i/W|0,t=(x>>5)+64*(y>>5);let p=[x,y];pts.push(p);if(!bins.has(t))bins.set(t,[]);bins.get(t).push(p)
 }
 function match(x,y){
  let t=(x>>5)+64*(y>>5),best=24*24,pt=null;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   let a=bins.get(t+i+j*64);if(!a)continue;
   for(let p of a){let d=(x-p[0])**2+(y-p[1])**2;if(d<best){best=d;pt=p}}
  }return pt
 }
 return {pts,match}
}
for(let k of D.score){
 let truth=M.mask(load('stage0/'+file(k.f)),true),dst=contour(truth);
 let grid=k.trim=Array(1920).fill(0),r=engine(D);
 let best=-1,keep,log=[];
 for(let iter=0;iter<=7;iter++){
   let s=r.skin(k.f),map=raster(r,s),src=contour(map);
   let iou=M.compare(truth,map);log.push([iou.body,s.bad.length]);
   if(s.bad.length)break;
   if(iou.full>best){best=iou.full;keep=grid.slice()}
   const [bx,by]=s.bones.buckle;
   let sum=new Float32Array(1920),weights=new Float32Array(960);
   function add(a,b,w){
    const [x,y]=a,U=(x-bx+480)/24,V=(y-by+432)/24,j=U|0,k=V|0;
    if(j<1||j>=28||k<1||k>=30)return;
    for(let u=j;u<=j+1;u++)for(let v=k;v<=k+1;v++){
      let i=u+v*30,weight=w*(1-Math.abs(U-u))*(1-Math.abs(V-v));
      weights[i]+=weight;sum[2*i]+=weight*(b[0]-x);sum[2*i+1]+=weight*(b[1]-y)
    }
   }
   for(let p of src.pts){let q=dst.match(...p);if(q)add(p,q,1)}
   for(let p of dst.pts){let q=src.match(...p);if(q)add(q,p,.6)}
   const clamp=x=>Math.max(0,Math.min(1,x));
   for(let i=0;i<960;i++){
     let x=bx-480+(i%30)*24,y=by-432+Math.floor(i/30)*24;
     let guard=clamp(Math.max((590-x)/50,(y-370)/35))*clamp((782-x)/75);
     if(y<365&&x>500)guard*=clamp((540-x)/40);
     for(let name of M.joints){let b=s.bones[name];guard=Math.min(guard,.14+Math.hypot(x-b[0],y-b[1])/40)}
     let cap=(x<450?19:13)*guard;
     for(let d=0;d<2;d++){
       let j=i*2+d;
       grid[j]=Math.min(cap,Math.max(-cap,grid[j]+.87*sum[j]/(weights[i]+1.1)))
     }
   }
   let temp=grid.slice();
   for(let j=62;j<1858;j++)grid[j]=Math.round(10*(.76*temp[j]+.06*(temp[j+2]+temp[j-2]+temp[j+60]+temp[j-60])))/10
 }
 k.trim=keep;
 console.log(k.f,log[0],log.at(-1),best)
}
write('rig/runner.json',D);

