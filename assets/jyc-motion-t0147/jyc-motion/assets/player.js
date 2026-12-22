// jyc/2. Pixels live in equipment slots. All coordinates are in the film plane.
// Rig, poses and time remap are editable independently of the viewer.
function actorEngine(model,urls) {
 const memo=new Map(),{frames:n,views,timeline,bounds}=model;
 const modulo=t=>((t%n)+n)%n;
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 const map=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
 function transform(q,B,T){
   const [x,y]=B[q.from],[u,v]=T[q.from],a=B[q.to][0]-x,b=B[q.to][1]-y,c=T[q.to][0]-u,d=T[q.to][1]-v;
   const den=a*a+b*b;
   if(!den||!(c*c+d*d))throw Error('zero-length bone '+q.id);
   const m=(a*c+b*d)/den,h=(a*d-b*c)/den;
   let M=[m,h,-h,m];
   if(q.pivot){
      if(q.kind==='hard')throw Error('hard layer needs a single axis');
      const j=B[q.pivot][0]-x,k=B[q.pivot][1]-y,r=T[q.pivot][0]-u,s=T[q.pivot][1]-v,D=a*k-b*j;
      if(Math.abs(D)<.0001)throw Error('collinear cloth pins '+q.id);
      M=[(c*k-b*r)/D,(d*k-b*s)/D,(a*r-c*j)/D,(a*s-d*j)/D]
   }
   M.push(u-M[0]*x-M[2]*y,v-M[1]*x-M[3]*y);return M;
 }
 // Local translations are measured in the parent basis at capture.
 // Additional joint rotations (degrees, y down) propagate to descendants;
 // a held item rotates around the palm, which remains fixed in its cuff.
 function keyPose(f,angles){
   const k=timeline[modulo(f)],view=views[k.key];
   if(!k.local)return {k,view,b:{...view.points,...k.points}};
   const b={},d={};
   for(const [name,parent]of Object.entries(model.parent)){
     const [x,y]=k.local[name],q=parent===null?0:d[parent];
     const [u,v]=parent===null?[0,0]:b[parent];
     const r=(k.angles?.[name]||0)+(angles?.[name]||0);
     if(!Number.isFinite(q+r+x+y))throw Error('invalid joint '+name);
     d[name]=q+r*Math.PI/180;
     b[name]=q?[u+x*Math.cos(q)-y*Math.sin(q),v+x*Math.sin(q)+y*Math.cos(q)]:[u+x,v+y];
   }
   return {k,view,b:{...b,...k.points}};
 }
 function pose(t,angles){
   const f=Math.floor(modulo(t)),{k,view,b}=keyPose(f,angles),next=keyPose(f+1,angles);
   const mix=k.hold?0:t-Math.floor(t);
   if(mix)for(const name in b)b[name]=lerp(b[name],next.b[name]||b[name],mix);
   const layers=view.pieces.map(q=>({...q,M:transform(q,view.points,b)}));
   return {f,key:String(k.key),b,view,layers,hand:k.hand||model.hand};
 }
 async function decodePage(url){const img=new Image();img.src=url;await img.decode();return img}
 async function page(key){
   key=String(key);
   if(memo.has(key))return memo.get(key);
   const task=(async()=>await decodePage(urls[key]))();memo.set(key,task);
   if(memo.size>7)memo.delete(memo.keys().next().value);
   return task;
 }
 function drawPart(g,image,q){
   g.save();g.transform(...q.M);
   for(const [u,v,w,h,x,y] of q.rects)g.drawImage(image,u,v,w,h,x,y,w,h);
   g.restore();
 }
 function draw(g,image,z,options={}){
   g.save();g.translate(-bounds[0],-bounds[1]);
   for(const q of z.layers){
      if(options.hidden?.has(q.id))continue;
      const override=options.replace?.[q.id];
      if(override)override(g,q,z,drawPart);else drawPart(g,image,q);
   }
   if(options.bones){
     g.save();g.lineCap='round';g.lineJoin='round';
     for(const [i,chain] of model.chains.entries()){
       const tint=['#fdea9b','#68ffde','#ffa88c','#bbd7ff'][i%4];g.beginPath();
       for(const [j,s] of chain.entries()){const xy=z.b[s];if(!xy)throw Error('Missing bone '+s);if(!j)g.moveTo(...xy);else g.lineTo(...xy)}
       g.lineWidth=5;g.strokeStyle='#0a2224';g.stroke();g.strokeStyle=tint;g.lineWidth=2.3;g.stroke();
       for(const s of chain){g.beginPath();g.arc(...z.b[s],4,0,7);g.fillStyle=z.view.hidden.includes(s)?'#133336':tint;g.fill();g.strokeStyle='#152729';g.lineWidth=1.4;g.stroke()}
     }
     g.restore()
   }
   g.restore();
 }
 function geometry(){
   const cell=16,c=document.createElement('canvas');c.width=2*cell;c.height=Math.max(...Object.values(views).map(v=>v.joints.length))*cell;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   return function test(z,img){
     const layers=Object.fromEntries(z.layers.map(v=>[v.id,v])),J=z.view.joints;
     let det=Infinity,math=0,boundary=0,straight=0,fail=[];
     for(const q of z.layers){
       const m=q.M;det=Math.min(det,m[0]*m[3]-m[1]*m[2]);
       if(q.kind==='hard'){
         const P=z.view.points[q.from],Q=z.view.points[q.to];
         for(let k=1;k<8;k++)straight=Math.max(straight,dist(map(m,lerp(P,Q,k/8)),lerp(z.b[q.from],z.b[q.to],k/8)))
       }
     }
     ctx.clearRect(0,0,c.width,c.height);
     for(let [i,[key,u,v]] of J.entries()){
       const P=z.b[key],x=Math.floor(P[0])-cell/2,y=Math.floor(P[1])-cell/2;
       const A=layers[u],B=layers[v],a=map(A.M,z.view.points[key]),b=map(B.M,z.view.points[key]);
       const e=Math.max(dist(a,P),dist(a,b),dist(b,P));math=Math.max(math,e);
       if(e>.1)fail.push({key,u,v,residual:e});
       for(let j=0;j<2;j++){
        ctx.save();ctx.beginPath();ctx.rect(j*cell,i*cell,cell,cell);ctx.clip();
        ctx.translate(j*cell-x,i*cell-y);drawPart(ctx,img,j?B:A);ctx.restore()
       }
     }
     const buf=ctx.getImageData(0,0,c.width,c.height).data;
     for(let [i,[key,u,v]] of J.entries()){
       const P=z.b[key],x0=P[0]-Math.floor(P[0])+cell/2,y0=P[1]-Math.floor(P[1])+cell/2;let ds=[99,99];
       for(let j=0;j<2;j++)for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){
         if(buf[4*((i*cell+y)*c.width+j*cell+x)+3]<128)continue;
         const dx=Math.max(0,Math.abs(x+.5-x0)-.5),dy=Math.max(0,Math.abs(y+.5-y0)-.5);
         ds[j]=Math.min(ds[j],Math.hypot(dx,dy));if(!ds[j]){y=cell;break}
       }
       let gap=ds[0]+ds[1];boundary=Math.max(boundary,gap);if(gap>1)fail.push({key,u,v,ds,gap});
     }
     return {det,math,boundary,straight,fail,pairs:J.length}
   }
 }
 return {pose,page,draw,geometry,drawPart,map};
}
