// Same 32 samples/frame and alpha edge probe as T-0137-E capture.mjs, on the new adapter.
import C from './core.cjs';
function mount(){
 const E=motion.engine,P=E.base,cell=20,grid=Object.assign(document.createElement('canvas'),{width:cell*2,height:cell*28}),c=grid.getContext('2d',{willReadFrequently:true});
 const pixel=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
 const lerp=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u),ds=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 
 const sample=(z,img)=>{
  let rows=z.view.joints,ls=Object.fromEntries(z.layers.map(l=>[l.id,l])),minDet=1e5,straight=0,math=0;
  for(let l of z.layers){
    const m=l.M;
    minDet=Math.min(minDet,m[0]*m[3]-m[1]*m[2]);
    if(l.type!=='H')continue;
    const a=l.B[l.from],b=l.B[l.to],p=pixel(m,a),q=pixel(m,b);
    for(let j=1;j<8;j++)straight=Math.max(straight,ds(pixel(m,lerp(a,b,j/8)),lerp(p,q,j/8)))
  }
  c.clearRect(0,0,grid.width,grid.height);
  for(let [i,[key,a,b]]of rows.entries()){
    const p=z.b[key];
    const [x,y]=p.map(v=>Math.floor(v)-cell/2);
    const l=ls[a],r=ls[b],s=pixel(l.M,l.B[key]),t=pixel(r.M,r.B[key]);
    math=Math.max(math,ds(p,s),ds(p,t),ds(s,t));
    for(let j=0;j<2;j++){
      c.save();c.beginPath();c.rect(j*cell,i*cell,cell,cell);c.clip();
      c.translate(j*cell-x,i*cell-y);P.layer(c,img,j?r:l);c.restore();
    }
  }
  const rgba=c.getImageData(0,0,grid.width,grid.height).data;
  let boundary=0,details=[];
  for(let [i,[key,a,b]] of rows.entries()){
    let p=z.b[key],d=[99,99];
    const x0=p[0]-Math.floor(p[0])+cell/2,y0=p[1]-Math.floor(p[1])+cell/2;
    for(let j=0;j<2;j++){
       for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){
          if(rgba[4*((i*cell+y)*grid.width+j*cell+x)+3]<128)continue;
          let dx=Math.max(0,Math.abs(x+.5-x0)-.5),dy=Math.max(0,Math.abs(y+.5-y0)-.5);
          d[j]=Math.min(d[j],Math.sqrt(dx*dx+dy*dy));
          if(!d[j]){y=cell;break}
       }
    }
    let err=d[0]+d[1];
    if(err>1)details.push({key,a,b,d,err});
    boundary=Math.max(boundary,err)
  }
  return {f:z.f,boundary,math,minDet,straight,n:rows.length,details}
 };
 
 window.surveySkin=async f=>{
   const images={};for(const k of new Set([P.keys(f),P.keys(f+1)]))images[k]=await E.page(k);
   const result=[];
   for(let i=0;i<(f===96?1:32);i++){
     const z=P.pose(f+i/32),s=sample(z,images[z.view.f]);
     if(E.cloth?.measure)s.skin=E.cloth.measure(z);
     result.push(s);
   }
   return result
 };
}
export default async (ev,out,has)=>{
 await ev('('+mount.toString()+')();true');
 const rows=[];for(let f=0;f<=96;f++)rows.push(...await ev('surveySkin('+f+')'));
 const max=k=>Math.max(...rows.map(x=>x[k]));
 const report={samples:rows.length,pairs:rows.reduce((n,row)=>n+row.n,0),anchor:max('math'),alphaBoundary:max('boundary'),minDet:Math.min(...rows.map(x=>x.minDet)),straight:max('straight')};
 C.write(C.p.join(out,'geometry.json'),{report,rows});return report;
};