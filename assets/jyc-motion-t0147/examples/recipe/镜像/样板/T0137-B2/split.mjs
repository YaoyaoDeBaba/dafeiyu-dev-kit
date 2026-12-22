// Partition ambiguous crop overlaps by their sockets. Keep a short bleed into adjacent parts.
// Bake into ordinary editable Path2D runs. No change to A rig, material or measurement.

import I from '../tools/io.cjs';
const name=process.argv[3]||'event';
if(!['event','next'].includes(name))throw Error('unknown set');
const B='T0137-B2/'+name+'/';
export default async function({ev}){
 if(I.fs.existsSync(B+'production.lock.json'))throw Error('sealed');
 const a=I.read(B+'character.json'),keys=I.read(B+'take.json').keys;
 const input=name==='next'?I.read(B+'author.json'):{};
 await ev('window.fn='+split.toString()+';true');
 for(let [id,d]of Object.entries(a.donors))d.cuts=await ev('fn('+JSON.stringify([a.parts,d.points,d.cuts,keys.find(k=>k.pose===id).order])+')');
 for(let [id,d]of Object.entries(a.donors)){
   for(let [layer,repl]of Object.entries(input[id]?.cuts||{}))Object.assign(d.cuts[layer],repl)
 }
 await ev('window.bridge='+bridge.toString()+';true');
 for(let [id,d]of Object.entries(a.donors)){
    const src='data:image/png;base64,'+I.fs.readFileSync(d.file).toString('base64');
    d.cuts=await ev('bridge('+JSON.stringify([d.cuts,src])+')');
 }
 I.write(B+'character.json',a)
}
function split([parts,b,cuts,order]){
 const W=1112,H=834,N=W*H,s=document.createElement('canvas');s.width=W;s.height=H;
 const g=s.getContext('2d',{willReadFrequently:true}),group=['train','waistA','waistB','skirt','flap','rearThigh','rearBoot','rearSole','thigh','boot','sole','sleeve','cuff','palm'];
 const masks={},owner=new Uint8Array(N),low=new Float32Array(N).fill(1e4),bounds={};
 const d=(x,y,p,q=p)=>{
   let u=q[0]-p[0],v=q[1]-p[1],a=x-p[0],z=y-p[1],t=Math.max(0,Math.min(1,(a*u+z*v)/(u*u+v*v||1)));
   return Math.sqrt((a-u*t)**2+(z-v*t)**2)
 };
 const [hx,hy]=b.hip, [ax,ay]=b.ankle, [bx,by]=b.ankleB;
 const forward=order.indexOf('flap')>order.indexOf('boot');
 for(const [num,k] of group.entries()){
  const l=parts[k],p=b[l.from],q=b[l.to]||p;
  const radius={train:66,waistA:35,waistB:35,skirt:48,rearThigh:29,rearBoot:23,rearSole:25,flap:27,thigh:28,boot:24,sole:25,sleeve:32,cuff:19,palm:20}[k];
  g.clearRect(0,0,W,H);g.fill(new Path2D(cuts[k].path));const buf=g.getImageData(0,0,W,H).data,mask=masks[k]=new Uint8Array(N);
  let left=W,top=H,right=0,bottom=0;
  for(let y=310;y<765;y++)for(let x=315;x<780;x++){
    const i=y*W+x;if(buf[4*i+3]<90)continue;
    left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);mask[i]=1;
    let w=d(x,y,p,q)/radius;
    if(k==='train')w=d(x,y,[hx-15,hy+12],[b.tail[0],b.tail[1]-23])/radius+.32;
    if(k==='skirt')w=d(x,y,b.belt,[hx-35,hy-20])/radius-.3;
    if(k==='waistA'||k==='waistB')w+=.95;
    if(k==='thigh')w-=.30;
    if(k==='boot'||k==='sole')w-=.32;
    if(k==='rearSole'||k==='sole'){
      let j=k==='sole'?ax:bx,h=k==='sole'?ay:by;
      if(y>h+12)w-=.38;
      if(q[0]>p[0]+12)w=d(x,y,[j-3,h+19],q)/24-.53;
    }
    // A hanging flap conceals the far boot. Do not pull its gold edge along with the calf.
    if(forward&&['rearThigh','rearBoot','rearSole'].includes(k)&&masks.flap?.[i])w+=1.25;
    if(k==='flap')w=d(x,y,[b.belt[0]-12,b.belt[1]+22],b.tab)/27+(forward?-.32:.35);
    if(k==='palm')w-=1.05;
    if(k==='cuff')w-=.5;
    if(w<low[i]){low[i]=w;owner[i]=num+1}
  }
  bounds[k]=[left,top,right,bottom];
 }
 for(const [num,k]of group.entries()){
   const l=parts[k],p=b[l.from],q=l.to&&b[l.to],m=masks[k],r=k==='palm'?1:k==='cuff'?3:7;
   const [L,T,R,D]=bounds[k],pad=new Uint8Array(N);
   for(let y=T;y<=D;y++)for(let x=L;x<=R;x++){
     let i=y*W+x;
     if(owner[i]===num+1||d(x,y,p)<9||q&&d(x,y,q)<8)pad.fill(1,i-r,i+r+1)
   }
   let path='',stroke='';
   for(let y=T;y<=D;y++){
     let start=0;
     for(let x=L;x<=R+1;x++){
       let i=y*W+x,keep=false;
       if(m[i])for(let j=-r;j<=r;j++)if(pad[i+j*W]){keep=true;break}
       if(keep&&forward&&k.startsWith('rear')&&owner[i]===group.indexOf('flap')+1&&d(x,y,p)>10&&d(x,y,q)>10)keep=false;
       if(keep&&!start)start=x;
       if(!keep&&start){path+='M'+start+' '+y+'H'+x+'v1H'+start+'Z';start=0}
     }
   }
   if(!path)throw Error('no material '+k);
   const cut=cuts[k];cut.path=path;
   // Permit the hidden textile only inside the actual crop.
   if(cut.paint)for(let op of cut.paint)op.permit=path;
 }
 return cuts
}
// Attach unclaimed source pixels at the boundary to the closest original cut.
// No render or fitted reference is used here. Keep the D4 material key intact.
async function bridge([cuts,url]){
 const image=new Image();image.src=url;await image.decode();
 const x0=344,y0=435,W=360,H=308,N=W*H,c=document.createElement('canvas');
 c.width=W;c.height=H;let g=c.getContext('2d',{willReadFrequently:true});
 g.translate(-x0,-y0);g.drawImage(image,0,0);
 const rgb=g.getImageData(0,0,W,H).data,owner=new Int16Array(N),inside=new Uint8Array(N);
 const names=Object.keys(cuts),queue=[];
 for(let [i,k]of names.entries()){
   if(k==='hair'||k==='head')continue;
   g.clearRect(x0,y0,W,H);g.fill(new Path2D(cuts[k].path));
   const z=g.getImageData(0,0,W,H).data;
   for(let p=0;p<N;p++)if(z[p*4+3]>=160)owner[p]=i+1
 }
 for(let i=0;i<N;i++){
    inside[i]=+(rgb[i*4+1]-Math.max(rgb[i*4],rgb[i*4+2])<9);
    if(owner[i]&&inside[i])queue.push(i)
 }
 const extra=new Map();
 for(let h=0;h<queue.length;h++){
   const i=queue[h];
   for(let j of [i-1,i+1,i-W,i+W]){
     if(!inside[j]||owner[j]||Math.abs(i%W-j%W)>1)continue;
     owner[j]=owner[i];queue.push(j);
     const k=names[owner[i]-1],x=j%W+x0,y=y0+Math.floor(j/W);
     if(!extra.has(k))extra.set(k,new Map());
     let rows=extra.get(k);if(!rows.has(y))rows.set(y,[]);rows.get(y).push(x)
   }
 }
 for(const [k,rows]of extra){
   // The paths can have opposite winding. Add runs with the original winding.
   const m=cuts[k].path.match(/-?[0-9]+/g).map(Number),r=cuts[k].path.includes('H')?1:Math.sign(m.reduce((sum,v,i)=>sum+(i%2?0:v*m[(i+3)%m.length]-m[(i+2)%m.length]*m[i+1]),0))||1;
   for(const [y,xs]of rows){
     xs.sort((a,b)=>a-b);
     for(let i=0;i<xs.length;){
       const l=xs[i]-1;while(i+1<xs.length&&xs[i+1]-xs[i]<=2)i++;
       const b=xs[i++]+2;
       cuts[k].path+='M'+(r>0?l:b)+' '+(y-1)+'H'+(r>0?b:l)+'v3H'+(r>0?l:b)+'Z'
     }
   }
 }
 return cuts
}
