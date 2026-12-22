// Preserve protected silhouettes. A disconnected cloth island can be real when a leg occludes
// the centre. Remove only the overlapping, opaque foreground weapon and tiny unattached fragments.
function cleanViews(R,rule){
 const {ctx}=R,stats={reassigned:[],weapon:0,islands:0,material:0,protected:0,byView:{}};
 for(const [id,view] of Object.entries(R.plates)){
   // Fold the textile back at its belt attachment. Use real pixels from inside the skirt.
   for(const id2 of ['waistA','waistB']){
     const l=view[id2],src=view.skirt;if(!l||!src)continue;
     const [p,q]=l.B.belt,r=rule.cover.contactBleed+1;
     const x=Math.min(l.x,Math.floor(p-r)),y=Math.min(l.y,Math.floor(q-r));
     const tile=R.make(Math.max(l.x+l.tile.width,Math.ceil(p+r))-x,Math.max(l.y+l.tile.height,Math.ceil(q+r))-y);
     const g=ctx(tile);g.drawImage(l.tile,l.x-x,l.y-y);g.globalCompositeOperation='destination-over';
     g.beginPath();g.arc(p-x,q-y,r,0,2*Math.PI);g.clip();g.drawImage(src.tile,src.x-x,src.y-y);
     Object.assign(l,{tile,x,y});
   }
   const blade=view.blade,hand=view.grip;
   const sw=R.W,source=ctx(R.img[id]).getImageData(0,0,sw,R.H).data;
   const copies=[blade,hand].filter(Boolean).map(l=>({l,a:ctx(l.tile).getImageData(0,0,l.tile.width,l.tile.height).data}));
   const overlap=(X,Y)=>copies.some(({l,a})=>{
      const x=X-l.x,y=Y-l.y,w=l.tile.width;
      return x>=0&&x<w&&y>=0&&y<l.tile.height&&a[4*(y*w+x)+3]>247
   });
   for(let name of ['flap','train','waistA','waistB','rearBoot','rearSole','sole','boot','skirt']){
     let t=view[name];if(!t)continue;
     const g=ctx(t.tile),{width:w,height:h}=t.tile,b=g.getImageData(0,0,w,h),d=b.data;
     const seen=new Uint8Array(w*h),sockets=[t.from,t.to].filter(Boolean).map(k=>t.B[k]);
     const pinned=(x,y)=>sockets.some(([a,b])=>(x-a)**2+(y-b)**2<=rule.cover.jointRadius**2);
     const s={weapon:0,specks:0};
     for(let i=0;i<w*h;i++){
       const x=t.x+i%w,y=t.y+Math.floor(i/w),k=i*4;
       if(!d[k+3]||pinned(x,y))continue;
       if((name==='sole'||name==='rearSole')&&y>=rule.screen.contact-4){
         const v=4*(sw*y+x),excess=source[v+1]-Math.max(source[v],source[v+2]);
         if(excess>8&&source[v+1]>=58){d[k+3]=0;s.shadow=(s.shadow||0)+1;continue}
       }
       if((name==='flap'||name==='skirt'||name.startsWith('waist'))&&x>=t.B.grip[0]-14&&y>=t.B.grip[1]-18&&overlap(x,y)){
         d[k+3]=0;s.weapon++;stats.weapon++
       }
     }
     for(let i=0;i<w*h;i++)if(!seen[i]&&d[i*4+3]>15){
       const q=[i];seen[i]=1;let pin=false;
       for(let n=0;n<q.length;n++){
          const a=q[n],x=a%w,y=Math.floor(a/w);
          if(pinned(x+t.x,y+t.y))pin=true;
          for(let v=a-w;v<=a+w;v+=w)for(let u=v-1;u<=v+1;u++){
            if(Math.abs(u%w-x)>1||seen[u]||!(d[u*4+3]>15))continue;
            seen[u]=1;q.push(u)
          }
       }
       if(pin||q.length>=rule.cover.removeIslandsBelow)continue;
       // Preserve isolated but deliberate gold trim and skin marks.
       if(q.some(p=>d[p*4]>140&&d[p*4+1]>76&&d[p*4+3]>200)){stats.protected++;continue}
       stats.islands++;for(const p of q)d[4*p+3]=0;s.specks+=q.length;
     }
     if(s.specks||s.weapon||s.shadow){g.putImageData(b,0,0);stats.byView[id+':'+name]=s;stats.material+=s.specks}
   }
   // A fragment split away from its boot by the front flap must not swing with the boot.
   // Give it to a neighbouring *connected* texture. Keep all RGBA in the same coordinates.
   const owners=rule.cover.ownership.map(k=>view[k]).filter(Boolean),bank=new Map();
   for(const l of owners){
      const {width:w,height:h}=l.tile,d=ctx(l.tile).getImageData(0,0,w,h);
      const alpha=new Uint8Array(w*h),groups=[];
      for(let i=0;i<w*h;i++)alpha[i]=+(d.data[i*4+3]>=128);
      for(let i=0;i<w*h;i++)if(alpha[i]===1){
        const q=[i];alpha[i]=2;let pin=false;
        for(let j=0;j<q.length;j++){
           const p=q[j],x=p%w,y=Math.floor(p/w);
           if(!pin)for(const pt of [l.from,l.to])if(pt&&(x+l.x-l.B[pt][0])**2+(y+l.y-l.B[pt][1])**2<=64)pin=true;
           for(let col=p-w;col<=p+w;col+=w)for(let k=col-1;k<=col+1;k++)if(alpha[k]===1&&Math.abs(k%w-x)<=1){alpha[k]=2;q.push(k)}
        }
        groups.push({q,pin})
      }
      groups.sort((a,b)=>b.q.length-a.q.length);
      for(let [i,z]of groups.entries())if(!i||z.pin)for(let p of z.q)alpha[p]=3;
      bank.set(l,{d,alpha,w,h,groups,add:[]})
   }
   for(let [l,b]of bank){
     for(const {pin,q}of b.groups.slice(1)){
       if(pin||q.length<8)continue;
       let choice=null,score=0;
       for(const [o,a]of bank){
         if(o===l)continue;
         let hit=0;
         for(const p of q){
           const x=l.x+p%b.w-o.x,y=l.y+Math.floor(p/b.w)-o.y;
           if(x<0||x>=a.w||y<0||y>=a.h)continue;
           const k=y*a.w+x;
           if(a.alpha[k]===3)hit+=2;
           else if(a.alpha[k-1]===3||a.alpha[k+1]===3||a.alpha[k-a.w]===3||a.alpha[k+a.w]===3)hit++
         }
         if(hit>score){choice=o;score=hit}
       }
       if(!choice||score<Math.max(3,Math.sqrt(q.length)*.35))continue;
       const pixels=bank.get(choice).add;
       for(let p of q){
          pixels.push([l.x+p%b.w,l.y+Math.floor(p/b.w),...b.d.data.subarray(p*4,p*4+4)]);
          b.d.data[p*4+3]=0
       }
       b.changed=true;
       stats.reassigned.push([id,l.id,choice.id,q.length]);
     }
   }
   for(const [l,b]of bank){
     if(b.changed)ctx(l.tile).putImageData(b.d,0,0);
     if(!b.add.length)continue;
     let x=l.x,y=l.y,x1=x+b.w,y1=y+b.h;
     for(const [u,v]of b.add){x=Math.min(x,u);y=Math.min(y,v);x1=Math.max(x1,u+1);y1=Math.max(y1,v+1)}
     const tile=R.make(x1-x,y1-y),g=ctx(tile),a=g.createImageData(x1-x,y1-y);
     for(const [u,v,...color]of b.add)a.data.set(color,4*((v-y)*(x1-x)+u-x));
     g.putImageData(a,0,0);g.drawImage(l.tile,l.x-x,l.y-y);Object.assign(l,{x,y,tile});
   }
 }
 return stats
}
function makeCover(R,rule){
 const {make,ctx,map}=R,surface=R.surface,g=ctx(surface),size=rule.cover.swap;
 const stats={crossings:0,underlapSamples:0},aux=make(),second=make(),u=ctx(aux),v=ctx(second);
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 // Inner backing extends only under the joint. Draw it behind all opaque parts.
 // It is made from the inside of the current limb, not a black patch over the skin or gold rim.
 // Pick a complete shin from the *same* set of registered angles. At a crossover
 // its opaque central strip provides lining wherever the current view was occluded.
 const backup=rule.limbs.map(limb=>{
   const scores=Object.values(R.plates).map(view=>{
     const plate=view[limb.boot],p=plate.B[limb.mouth],q=plate.B[limb.ankle],len=R.dist(p,q);
     const g=ctx(plate.tile),{width:w,height:h}=plate.tile,data=g.getImageData(0,0,w,h).data;
     let score=0;
     for(let t=.1;t<1;t+=.05)for(let s=-12;s<=12;s+=3){
       const x=Math.round(p[0]+(q[0]-p[0])*t+(p[1]-q[1])*s/len)-plate.x;
       const y=Math.round(p[1]+(q[1]-p[1])*t+(q[0]-p[0])*s/len)-plate.y;
       if(x>=0&&x<w&&y>=0&&y<h&&data[4*(w*y+x)+3]>180)score++
     }
     return {plate,score}
   });
   return scores.sort((a,b)=>b.score-a.score)[0].plate
 });
 function lining(b,layers,u){
   g.save();g.globalCompositeOperation='destination-over';
   for(let [index,limb] of rule.limbs.entries()){
     const skirt=layers.find(t=>t.id===limb.thigh),boot=layers.find(t=>t.id===limb.boot);
     for(let [t,k,end,r]of [[skirt,limb.hip,limb.mouth,14],[boot,limb.mouth,limb.ankle,10],[boot,limb.ankle,limb.mouth,8]]){
       const p=b[k],q=b[end],phi=Math.atan2(q[1]-p[1],q[0]-p[0]);
       const cx=t.B[k][0]-t.x,cy=t.B[k][1]-t.y;
       g.save();g.translate(...p);g.rotate(phi);g.beginPath();g.ellipse(2,0,r*1.28,r,0,0,Math.PI*2);g.clip();
       g.rotate(-phi);g.drawImage(t.tile,cx-r*.52,cy-r*.52,r*1.04,r*1.04,-r*1.5,-r*1.5,r*3,r*3);g.restore()
     }
     const p=b[limb.mouth],q=b[limb.ankle],len=R.dist(p,q),plate=backup[index];
     const width=Math.min(13,len*.16)*smooth(Math.min(u,1-u)*3);
     g.save();g.beginPath();g.moveTo(p[0],p[1]);
     for(const [h,d]of [[.14,-1],[.8,-.72],[1,0],[.8,.72],[.14,1]]){
        g.lineTo(p[0]+(q[0]-p[0])*h+(q[1]-p[1])*d*width/len,p[1]+(q[1]-p[1])*h-(q[0]-p[0])*d*width/len)
     }
     g.closePath();g.clip();g.transform(...R.matrix(plate,b));g.drawImage(plate.tile,plate.x,plate.y);g.restore()
   }
   g.restore();stats.underlapSamples++
 }
 function draw(b,layers,n){
   R.draw(b,{layers});
   if(n.u===0||n.u===1)return;
   const {a,z}=n;
   // A single geometry at a single instant. Swap front/back only where the two stacks intersect.
   const t=smooth((n.u-size[0])/(size[1]-size[0]));
   if(t>0&&t<1&&a.stack.join()!==z.stack.join()){
     const ordered=new Map(layers.map(l=>[l.id,l]));
     function redraw(c,ids){
       c.resetTransform();c.clearRect(0,0,c.canvas.width,c.canvas.height);
       for(let id of ids){let l=ordered.get(id);c.setTransform(...l.M);c.drawImage(l.tile,l.x,l.y)}
       c.resetTransform()
     }
     redraw(u,a.stack);redraw(v,z.stack);
     g.save();g.clearRect(0,0,R.W,R.H);g.globalCompositeOperation='lighter';
     g.globalAlpha=1-t;g.drawImage(aux,0,0);g.globalAlpha=t;g.drawImage(second,0,0);g.restore();
     stats.crossings++
   }
   lining(b,layers,n.u)
 }
 return {draw,stats}
}
