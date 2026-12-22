// Read the actual offline player back, including both VFX choices, before composing
// any review sheets. A separate geometry pass uses the real sampled atlas alpha.
import {open,put,D} from './open.mjs';
import I from '../../tools/io.cjs';
function instrumentation(){
 const M=motion,P=M.player,A=M.atlas,canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const proof=canvas(P.w,P.h),paint=proof.getContext('2d',{willReadFrequently:true}),ink=document.getElementById('ink');
 const flat=canvas(P.w,P.h),paper=paperStage(P.w/P.h),g=flat.getContext('2d'),cell=20,grid=canvas(cell*2,cell*28),c=grid.getContext('2d',{willReadFrequently:true});
 const pixel=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
 const lerp=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u),ds=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const seek=async f=>{
   await M.seek(f);
   const v=P.pose(f),draw=A.want(v.view.f).im;
   const source=ink.getContext('2d').getImageData(0,0,P.w,P.h).data;
   g.drawImage(paper,0,0,P.w,P.h);footShade(g,v);g.drawImage(ink,0,0);
   paint.clearRect(0,0,P.w,P.h);P.draw(paint,draw,v,M.lights);
   const rendered=paint.getImageData(0,0,P.w,P.h).data;
   let diff=0;for(let i=0;i<rendered.length;i+=4)if(source[i]!==rendered[i]||source[i+1]!==rendered[i+1]||source[i+2]!==rendered[i+2]||source[i+3]!==rendered[i+3])diff++;
   const single=ink.toDataURL('image/png');
   let alternate=null;
   if(v.e.arc||v.e.sweep){
     paint.clearRect(0,0,P.w,P.h);P.draw(paint,draw,v,M.lights,{vfx:'film'});alternate=proof.toDataURL('image/png');
   }
   return {single,alternate,paper:flat.toDataURL('image/png'),stat:{f,e:v.e,points:v.b,light:P.lightKey(v),diff,n:v.layers.length,blade:v.layers.filter(l=>l.id.startsWith('blade_')).map(l=>l.id)}}
 };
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
 const geometry=async f=>{
   const result=[];
   for(let v of new Set([P.keys(f),P.keys(f+1)]))await A.want(v).ready;
   for(let i=0;i<(f===96?1:32);i++){
     let z=P.pose(f+i/32),img=A.want(z.view.f).im;
     if(!img)throw Error('missing view '+z.view.f);result.push(sample(z,img))
   }
   return result
 };
 return {seek,geometry}
}
export default async function(api){
 const {ev}=api;await open(api);
 for(let name of ['render','matte','alternate'])I.fs.mkdirSync(D+'work/'+name,{recursive:true});
 const data={hash:I.sha(D+'index.html'),frames:[],samples:[]};
 await ev('document.getElementById("alpha").click();window.capture=('+instrumentation.toString()+')();true');
 for(let f=0;f<=96;f++){
    let {single,alternate,paper,stat}=await ev('capture.seek('+f+')');
    put(single,'work/matte/'+I.file(f));put(paper,'work/render/'+I.file(f));if(alternate)put(alternate,'work/alternate/'+I.file(f));
    data.frames.push(stat);
    data.samples.push(...await ev('capture.geometry('+f+')'));
    if(f%24===0)console.log('Readback F'+f+' elapsed '+Math.round(process.uptime())+'s');
 }
 I.write(D+'proof/geometry.json',data);
 const names=Object.groupBy(data.samples.flatMap(r=>r.details.map(d=>({f:r.f,...d}))),r=>r.key);
 console.log(data.samples.length,'samples',Object.fromEntries(Object.entries(names).map(([k,v])=>[k,[v.length,v[0].f,Math.max(...v.map(a=>a.err))]])));
 console.log('diff',data.frames.reduce((s,r)=>s+r.diff,0));
}
