// Key timing, sockets, exposure order and the choice of donor are independent.
// A segment can reuse a previously cut plate, mirror the order of two controls or hold a pose.
function animator(R,take){
 const {make,ctx,map,bind,keys,plates,order,actor,need,valid}=R;
 const {planes,buffers,parts,landmarks}=actor;
 const ease=t=>t*t*(3-2*t),sat=t=>Math.max(0,Math.min(1,t)),lerp=(x,y,u)=>x+(y-x)*u;
 const C=take.keys.map((k,i)=>{
   need(Number.isFinite(k.at)&&(!i||k.at>take.keys[i-1].at),'keys out of order');
   need(keys[k.pose],'unknown pose '+k.pose);
   const p=k.points?{...keys[k.pose],...k.points}:keys[k.pose];
   for(let [n,v]of Object.entries(p))need(valid(v)&&bind[n],k.at+' '+n);
   const stack=k.order||order;
   need(stack.length===order.length&&new Set(stack).size===order.length&&stack.every(n=>order.includes(n)),'layer order '+k.at);
   const views={};
   for(let id of order){
     let v=k.views?.[id]??(plates[k.pose][id]?k.pose:actor.rest);
     need(plates[v]?.[id],'missing view '+id+' at '+k.at);
     views[id]=plates[v][id]
   }
   for(const id of [...Object.keys(k.views||{}),...Object.keys(k.bend||{}),...Object.keys(k.next?.transition||{})])need(parts[id],'unknown layer '+id);
   return {...k,p,stack,views}
 });
 need(C.length>=2&&take.fps>0,'need timebase and controls');
 function exposure(n,id){
   const {s,u,right}=n,c=s.transition?.[id]||{};
   const v=right?1-u:u,duration=c.duration??s.duration??1;
   need(duration>0,'transition '+id);
   if(c.step!=null)return v>c.step?1:0;
   return ease(sat(c.align==='alt'?1-(1-v)/duration:v/duration))
 }
 function span(f){
   need(Number.isFinite(f)&&f>=C[0].at&&f<=C.at(-1).at,'outside take '+f);
   let i=1;while(i<C.length-1&&C[i].at<f)i++;
   let a=C[i-1],z=C[i],s=a.next||{},u=(f-a.at)/(z.at-a.at),right=s.primary==='right';
   return {a,z,s,u,right,primary:right?z:a,other:right?a:z}
 }
 function pose(n){
   let {a,z,u,s,primary,other}=n,L=a.p,H=z.p,b={};
   if(u===0||u===1)return u?H:L;
   if(s.hold)return L;
   for(let k of Object.keys(bind)){
     const lead=s.lead?.[k],t=lead!=null?u*(lead+(1-lead)*u):s.curve==='smooth'?ease(u):u;
     b[k]=L[k].map((v,i)=>lerp(v,H[k][i],t))
   }
   function arcs(phase){
     for(let q of s.arc||[])if((q.phase||'after')===phase){
       let r=q.ref==='rest'?bind:q.ref==='left'?L:H,d=R.dist(r[q.axis[0]],r[q.axis[1]]);
       let offset=(q.scale??1)*d*4*u*(1-u);
       b[q.joint]=b[q.joint].map((x,i)=>x+q.offset[i]*offset)
     }
   }
   arcs('before');
   for(const {part,guide,end,point,tip} of planes){
     const project=p=>{
       let T=R.matrix({from:guide,to:end,B:p},b);
       return [point,tip].map(k=>map(T,p[k]))
     };
     const A=project(primary.p),B=project(other.p),v=exposure(n,part);
     for(const [i,k] of [point,tip].entries())b[k]=A[i].map((x,j)=>lerp(x,B[i][j],v))
   }
   arcs('after');
   for(const {origin,tip,length,power} of s.roll||[]){
     let A=b[origin],T=b[tip],r=Math.atan2(T[1]-A[1],T[0]-A[0]);
     if(power!=null)r*=(1-u)**power;
     b[tip]=[A[0]+length*Math.cos(r),A[1]+length*Math.sin(r)]
   }
   return b
 }
 const work=new Map();
 function tile(l,w,h){
   let t=work.get(l);if(!t){t=make(w,h);work.set(l,t)}
   const g=ctx(t);g.resetTransform();g.clearRect(0,0,w,h);return [t,g]
 }
 // Register endpoint plates to one bone. Interpolate signed boundary distances rather
 // than stacking two translucent rims. Matching axial transforms make this cache pose-independent.
 const aligned=new Map();
 function signed(bytes,w,h){
   const field=new Float32Array(w*h);
   for(let i=0;i<field.length;i++){let a=bytes[4*i+3];field[i]=a===0||a===255?1e4:Math.abs(a/255-.5)}
   for(const d of [1,-1])for(let y=d>0?0:h-1;y>=0&&y<h;y+=d)for(let x=d>0?0:w-1;x>=0&&x<w;x+=d){
     let i=w*y+x,s=bytes[4*i+3]>=128;
     for(let k of [d,d*w,d*(w-1),d*(w+1)]){
       const j=i-k;if(j<0||j>=field.length||Math.abs(j%w-x)>1)continue;
       let len=Math.abs(k)===1||Math.abs(k)===w?1:Math.SQRT2;
       field[i]=Math.min(field[i],(bytes[4*j+3]>=128)===s?field[j]+len:.5*len)
     }
   }
   for(let i=0;i<field.length;i++)if(bytes[4*i+3]<128)field[i]*=-1;
   return field
 }
 function alignedLayer(l,alt,wgt){
   const key=l.id+":"+l.view+":"+alt.view;
   if(!aligned.has(key)){
     const M=R.matrix(alt,l.B),v=[l,alt].flatMap(t=>[t.x,t.x+t.tile.width].flatMap(x=>[t.y,t.y+t.tile.height].map(y=>t===l?[x,y]:map(M,[x,y]))));
     const X=v.map(t=>t[0]),Y=v.map(t=>t[1]),x=Math.floor(Math.min(...X))-2,y=Math.floor(Math.min(...Y))-2,
           w=Math.ceil(Math.max(...X))-x+2,h=Math.ceil(Math.max(...Y))-y+2;
     const canvas=make(w,h),p=ctx(canvas);
     function field(t){
       p.resetTransform();p.clearRect(0,0,w,h);p.translate(-x,-y);if(t===alt)p.transform(...M);
       p.drawImage(t.tile,t.x,t.y);let src=p.getImageData(0,0,w,h).data;
       return [src,signed(src,w,h)]
     }
     aligned.set(key,{x,y,w,h,canvas,p,A:field(l),B:field(alt),pic:p.createImageData(w,h)})
   }
   const {x,y,w,h,canvas,p,A:[a,sa],B:[b,sb],pic}=aligned.get(key),dst=pic.data;
   for(let i=0;i<w*h;i++){
     const k=i*4;dst[k+3]=255*(lerp(sa[i],sb[i],wgt)+.5);
     if(!dst[k+3])continue;
     const wa=a[k+3]*(1-wgt),wb=b[k+3]*wgt;
     for(let c=0;c<3;c++)dst[k+c]=(wa*a[k+c]+wb*b[k+c])/(wa+wb||1)
   }
   p.putImageData(pic,0,0);return {...l,tile:canvas,x,y}
 }
 function layer(id,b,n){
   const {primary,a,z,u}=n,l=primary.views[id],alt=n.other.views[id],mode=parts[id].mode;
   if(mode==='bend'){
     const dx=lerp(a.bend?.[id]||0,z.bend?.[id]||0,u);
     if(!dx)return l;
     const pad=Math.max(buffers.bendPadding,Math.ceil(Math.abs(dx))+1),[t,g]=tile(l,l.tile.width+2*pad,l.tile.height);
     let y0=l.B[l.from][1],y1=l.B[l.to][1];need(y1!==y0,'horizontal bend needs a vertical axis');
     for(let i=0;i<t.height;i++){
       const y=l.y+i,v=sat((y-y0)/(y1-y0));
       g.drawImage(l.tile,0,i,l.tile.width,1,pad+Math.sin(v*Math.PI)*dx,i,l.tile.width,1)
     }
     return {...l,x:l.x-pad,tile:t}
   }
   if(l===alt)return l;
   const weight=exposure(n,id);
   if(weight===1)return alt;if(weight===0)return l;
   if(mode==='distance')return alignedLayer(l,alt,weight);
   if(mode==='switch')return weight>=.5?alt:l;
   if(mode==='sections'){
     const [cw,ch,ox,oy,floor]=buffers.sections;
     // Skin the cloth on matching strips: register the top/bottom hem of each bone-space
     // column before blending fabric colors. One silhouette, even during a 90 degree turn.
     const [pic,g]=tile(l,cw,ch),x=Math.round(b[l.from][0])-ox,y=Math.round(b[l.from][1])-oy;
     function strip(a){
      const [tmp,p]=tile(a.id+(a===l?'A':'B'),cw,ch);
      p.save();p.translate(-x,-y);p.transform(...R.matrix(a,b));p.drawImage(a.tile,a.x,a.y);p.restore();
      let data=p.getImageData(0,0,cw,ch).data,edges=[];
      for(let i=0;i<cw;i++){
        let j=0,h=ch-1;
        while(j<ch&&data[4*(cw*j+i)+3]<floor)j++;
        while(h>=j&&data[4*(cw*h+i)+3]<floor)h--;
        if(h>=j)edges.push([i,j,h+1]);
      }
      need(edges.length>1,'cloth clipped '+id);return {tmp,edges}
     }
     const a=strip(l),q=strip(alt),lo=Math.round(lerp(a.edges[0][0],q.edges[0][0],weight)),hi=Math.round(lerp(a.edges.at(-1)[0],q.edges.at(-1)[0],weight));
     g.save();g.imageSmoothingEnabled=false;g.globalCompositeOperation='lighter';
     for(let i=lo;i<=hi;i++){
       let h=(i-lo)/(hi-lo),u=a.edges[Math.round(h*(a.edges.length-1))],v=q.edges[Math.round(h*(q.edges.length-1))];
       const top=Math.round(lerp(u[1],v[1],weight)),end=Math.round(lerp(u[2],v[2],weight));
       g.globalAlpha=1-weight;g.drawImage(a.tmp,u[0],u[1],1,u[2]-u[1],i,top,1,end-top);
       g.globalAlpha=weight;g.drawImage(q.tmp,v[0],v[1],1,v[2]-v[1],i,top,1,end-top)
     }g.restore();return {...l,tile:pic,x,y,B:b}
   }
   const main=weight>.5?alt:l,other=main===l?alt:l,ratio=main===l?weight:1-weight;
   const [cw,ch,ox,oy]=buffers.registered,[pic,g]=tile(l,cw,ch),x=Math.floor(main.B[main.from][0])-ox,y=Math.floor(main.B[main.from][1])-oy;
   g.save();g.globalCompositeOperation='lighter';
   g.translate(-x,-y);g.globalAlpha=1-ratio;g.drawImage(main.tile,main.x,main.y);
   const local=new DOMMatrix(R.matrix(main,b)).inverse().multiply(new DOMMatrix(R.matrix(other,b)));
   g.transform(local.a,local.b,local.c,local.d,local.e,local.f);g.globalAlpha=ratio;g.drawImage(other.tile,other.x,other.y);g.restore();
   return {...main,tile:pic,x,y}
 }
 function frame(f){
   let n=span(f);
   if(n.s.hold&&n.u<1)n.u=0;
   const b=pose(n),stack=n.u>=(n.s.swapOrderAt??1)?n.z.stack:n.a.stack;
   const layers=stack.map(id=>layer(id,b,n));
   R.draw(b,{layers});
   const test=R.check(b,layers),actual={};
   for(let [name,[id,point]]of Object.entries(landmarks)){
     let l=layers.find(t=>t.id===id);
     const target=l.markers?.[name]??point;
     actual[name]=map(l.M,typeof target==='string'?l.B[target]:target);
   }
   return {test,actual,b,layers}
 }
 return {frame,controls:C.map(k=>k.at)}
}
