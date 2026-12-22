// Browser module loaded in an isolated offline renderer. No film frame IDs in the solver.
async function buildRig(actor,profile,urls){
 const {parts,order,joints,buffers,planes,donors,rest,size:[W,H]}=actor;
 const make=(w=W,h=H)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const ctx=c=>c.getContext('2d',{willReadFrequently:true}),surface=make(),g=ctx(surface);
 const image=async s=>{let a=new Image;a.src=s;await a.decode();return a};
 const material=createMaterial(profile,W,H,make,ctx);
 const raw=make(),bind=structuredClone(donors[rest].points),keys={},plates={},imgs={};
 const need=(x,what)=>{if(!x)throw Error('Rig: '+what)};
 const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 const area=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x);
 const tri=(p,a,b,c)=>{
    let [x,y]=p[a],q=p[b],r=p[c];
    need(Math.abs(area(p[a],q,r))>1e-6,'degenerate '+[a,b,c]);
    return new DOMMatrix([q[0]-x,q[1]-y,r[0]-x,r[1]-y,x,y])
 };
 const leading=new Map(planes.map(t=>[t.part,t]));
 const modes=['bend','distance','switch','sections','registered'];
 need(actor.version===1&&new Set(order).size===order.length&&order.length===Object.keys(parts).length,'part order');
 for(const id of order){
    let p=parts[id];
    need(p&&['H','S','L'].includes(p.type)&&modes.includes(p.mode),'unknown '+id);
    need(valid(bind[p.from])&&(!p.to||valid(bind[p.to]))&&donors[rest].cuts[id],'socket or rest texture '+id);
    need(p.type==='S'||!['bend','sections'].includes(p.mode),'hard surface bending '+id)
 }
 for(const [point,a,b]of joints)need(valid(bind[point])&&[a,b].every(k=>[parts[k]?.from,parts[k]?.to].includes(point)),'shared '+[point,a,b]);
 for(let [name,d] of Object.entries(donors)){
   const p=keys[name]=name===rest?bind:structuredClone(d.points);
   for(let k of Object.keys(donors[rest].points))need(valid(p[k]),name+' missing '+k)
 }
 for(const h of planes){
   const {part,point,end,tip,lip,guide}=h;
   need(parts[part].from===point&&parts[part].to===end,'incompatible plane '+part);
   const ref=tri(bind,end,lip,tip).inverse();
   for(let p of Object.values(keys)){
     p[guide]=p[point];
     if(p!==bind){
       const q=tri(p,end,lip,tip).multiply(ref).transformPoint(new DOMPoint(...bind[point]));
       p[point]=[q.x,q.y];
     }
     need(area(p[point],p[end],p[tip])*area(bind[point],bind[end],bind[tip])>0,'flipped plate '+part)
   }
 }
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const map=([a,b,c,d,e,h],[x,y])=>[a*x+c*y+e,b*x+d*y+h];
 const unit=[1,0,0,1,0,0],mix=(a,b,u)=>a+(b-a)*u;
 function under(top,back){
   const x=Math.min(top.x,back.x),y=Math.min(top.y,back.y);
   const canvas=make(Math.max(top.x+top.tile.width,back.x+back.tile.width)-x,Math.max(top.y+top.tile.height,back.y+back.tile.height)-y);
   for(let part of [back,top])ctx(canvas).drawImage(part.tile,part.x-x,part.y-y);
   Object.assign(top,{tile:canvas,x,y})
 }

 for(const [name,d] of Object.entries(donors)){
   const canvas=imgs[name]=name===rest?raw:make(),img=await image(urls[name]);
   need(img.naturalWidth===W&&img.naturalHeight===H,'source size '+name);
   ctx(canvas).drawImage(img,0,0);
   const pixels=ctx(canvas).getImageData(0,0,W,H),bank=plates[name]={};
   for(const [id,z] of Object.entries(d.cuts)){
     let {type,from,to,label}=parts[id]||z;
     const tag=name+':'+id,desc=[id,z.label||label,type,from,to,z.path];
     let tile=bank[id]=material.cut(desc,pixels,keys[name],tag);
     tile.view=name;
     tile.markers=z.landmarks||{};
     for(let op of z.paint||[])material.paint(tile,op,tag);
     need(tile.tile.width&&tile.tile.height,tag+' empty')
   }
   for(const [id,z] of Object.entries(d.cuts))for(let h of z.under||[]){
     const a=bank[id],b=bank[h];
     need(b&&a.from===b.from&&a.to===b.to,'underlay must share its attachment '+h);
     under(a,b)
   }
 }
 const pieces=order.map(k=>plates[rest][k]),reference=ctx(raw).getImageData(0,0,W,H);
 function matrix(l,b){
   const {from,to,B}=l,A=B[from],T=b[from];
   if(!to)return [1,0,0,1,T[0]-A[0],T[1]-A[1]];
   // For a plate whose angle changes, two sockets plus a rim tip define one planar
   // affine map. A line on a hard plate remains straight. All three points are shared
   // by the two local views when sampling the atlas.
   if(leading.has(l.id)){
     if(B===b)return unit;
     const {point,end,tip}=leading.get(l.id),basis=p=>tri(p,point,end,tip);
     let m=basis(b).multiply(basis(B).inverse());
     return [m.a,m.b,m.c,m.d,m.e,m.f]
   }
   let C=B[to],D=b[to],x=C[0]-A[0],y=C[1]-A[1],u=D[0]-T[0],v=D[1]-T[1],L=x*x+y*y;
   need(L>1e-10&&u*u+v*v>1e-10,'zero length '+l.id);
   const len=Math.sqrt(L/(u*u+v*v));
   let a=(u*x+v*y*len)/L,q=(v*x-u*y*len)/L,c=(u*y-v*x*len)/L,d=(v*y+u*x*len)/L;
   return [a,q,c,d,T[0]-a*A[0]-c*A[1],T[1]-q*A[0]-d*A[1]].map(t=>Math.abs(t-Math.round(t))<1e-9?Math.round(t):t)
 }
 const part=id=>pieces.find(p=>p.id===id);
 function draw(b,options={}){
   let layers=options.layers||pieces;
   g.clearRect(0,0,W,H);
   for(let l of layers){
     l.M=matrix(l,b);g.save();g.setTransform(...l.M);
     if(options.pre)options.pre(g,l,b);
     g.drawImage(l.tile,l.x,l.y);g.restore();if(options.after)options.after(g,l,b)
   }
   return surface
 }
 function check(b,layers=pieces){
   let result=[],straight=0,det=Infinity;const get=id=>layers.find(p=>p.id===id);
   for(let l of layers){
     let [a,c,d,e]=l.M;det=Math.min(det,a*e-c*d);
     if(l.type!=='H')continue;
     let P=l.B[l.from],Q=l.to?l.B[l.to]:[l.x+l.tile.width,l.y+l.tile.height];
     for(let j=1;j<8;j++)straight=Math.max(straight,dist(map(l.M,P.map((z,i)=>mix(z,Q[i],j/8))),map(l.M,P).map((z,i)=>mix(z,map(l.M,Q)[i],j/8))))
   }
   const zoom=make(18,18),z=ctx(zoom);
   function edge(l,pt){
    z.resetTransform();z.clearRect(0,0,18,18);
    // Render a patch at the actual output pixel lattice. Distance to solid material, not just to pivot.
    let X=Math.floor(pt[0])-9,Y=Math.floor(pt[1])-9;z.translate(-X,-Y);z.transform(...l.M);z.drawImage(l.tile,l.x,l.y);
    const v=z.getImageData(0,0,18,18).data;let min=99;
    for(let y=0;y<18;y++)for(let x=0;x<18;x++)if(v[4*(y*18+x)+3]>=128)
     min=Math.min(min,Math.hypot(Math.max(0,Math.abs(x+X+.5-pt[0])-.5),Math.max(0,Math.abs(y+Y+.5-pt[1])-.5)));
    return min
   }
   for(let [name,i,j]of joints){
    const a=get(i),q=get(j),p=b[name],u=map(a.M,a.B[name]),v=map(q.M,q.B[name]);
    let math=Math.max(dist(u,v),dist(p,u),dist(p,v)),left=edge(a,p),right=edge(q,p);
    result.push({name,i,j,math,left,right,seam:left+right})
   }
   return {math:Math.max(...result.map(x=>x.math)),boundary:Math.max(...result.map(x=>x.seam)),straight,det,joints:result}
 }
 const snap=c=>c.toDataURL().split(',')[1];
 function metrics(ref,marks,actual){
   const A=ctx(ref).getImageData(0,0,W,H).data,B=g.getImageData(0,0,W,H).data;
   let score=measurement().score(A,B,marks,actual);
   return {...score,actual}
 }
 function face({id,box:[x0,y0,x1,y1]}){
   const B=g.getImageData(0,0,W,H).data,head=part(id),d=ctx(head.tile).getImageData(0,0,head.tile.width,head.tile.height).data;
   let count=0,bad=0,max=0;
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
     let i=4*((y-head.y)*head.tile.width+x-head.x);if(d[i+3]!==255)continue;
     let k=4*(W*y+x),delta=0;for(let j=0;j<3;j++)delta=Math.max(delta,Math.abs(B[k+j]-reference.data[k+j]));
     count++;bad+=+(delta>0);max=Math.max(max,delta)
   }
   return {count,bad,max}
 }

 return {W,H,actor,pieces,material,keys,img:imgs,plates,order,joints,make,ctx,surface,raw,bind,map,dist,matrix,draw,check,face,metrics,snap,need,valid};
}
