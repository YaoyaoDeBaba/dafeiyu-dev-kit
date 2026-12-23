// Cut authored key poses into separate movable attachments using A3's offline renderer.
// An overlap is only built UNDER an opaque neighbouring piece, never into the background.
import C from './core.cjs';
const {p,id,fresh,guard,full,fs,json,write,sha,assert,copy,record}=C;
const dest=k=>full('work/keycuts/'+id(k));
export default async function({ev,call,errors,network}){
 const tag=id(process.argv[3]),name=id(process.argv[4]),from=guard(C.root,full('projects/'+name));
 const folder=p.join(from,'maps'),out=fresh(dest(tag));
 const catalog={schema:'jyc/cuts-1',name,tag,cut:sha(p.join(import.meta.dirname,'skin-cut.mjs')),views:{}};
 const cache=process.argv[5]&&!process.argv[5].startsWith('--')?dest(process.argv[5]):null;
 const prev=cache&&json(p.join(cache,'catalog.json'));
 await ev('('+mount.toString()+')();true');
 for(const file of fs.readdirSync(folder).filter(n=>n.endsWith('.json')).sort()){
   const k=id(p.basename(file,'.json')),map=guard(from,p.join(folder,file)),paint=guard(from,p.join(from,'paint',k+'.png'));
   const spec=json(map),sample={map:sha(map),paint:sha(paint)};
   const path=k+'.png',output=p.join(out,path);
   if(prev?.cut===catalog.cut&&prev.views[k]?.map===sample.map&&prev.views[k].paint===sample.paint){
      const old=prev.views[k];assert.equal(sha(p.join(cache,path)),old.sha256);
      for(const file of [path,k+'-mask.png'])copy(guard(cache,p.join(cache,file)),p.join(out,file));
      catalog.views[k]=old;console.log(k,'verified reuse');continue;
   }
   assert(spec.order?.length>2&&spec.paths&&spec.pins&&spec.order.length===new Set(spec.order).size,k+' layout');
   const raw=fs.readFileSync(paint).toString('base64');
   await ev("window.inkText='';true");
   for(let i=0;i<raw.length;i+=600000)await ev("inkText+='"+raw.slice(i,i+600000)+"';true");
   const data=await ev('prepare('+JSON.stringify(spec)+')');
   const {sizes,...meta}=data;
   for(const [i,n]of sizes.entries()){
     let url='';for(let j=0;j<n;j+=720000)url+=await ev('result['+i+'].slice('+j+','+(j+720000)+')');
     write(i?p.join(out,k+'-mask.png'):output,Buffer.from(url.split(',')[1],'base64'));
   }
   catalog.views[k]={...sample,...meta,file:'skin/'+path,sha256:sha(output),pins:spec.pins,glow:spec.glow||[],runes:spec.runes||[],bone:spec.bone||{},notes:spec.notes||''};
   console.log(k,meta.width,meta.height,meta.pieces.length,'pieces,',meta.pixels,'painted pixels,',meta.filled,'occluded,',record(output).sha8);
 }
 assert(!errors.length&&!network.length);
 write(p.join(out,'catalog.json'),catalog);
}
function mount(){
 const surface=(width,height)=>Object.assign(document.createElement('canvas'),{width,height}).getContext('2d',{willReadFrequently:true});
 const ok=(q,t)=>{if(!q)throw Error(t)};
 window.prepare=async spec=>{
   const im=new Image();im.src='data:image/png;base64,'+inkText;await im.decode();window.inkText='';
   const w=im.width,h=im.height,n=w*h;
   ok(w===spec.size[0]&&h===spec.size[1]&&n<24000000,'unexpected paint size');
   const g=surface(w,h);g.drawImage(im,0,0);
   const rgba=g.getImageData(0,0,w,h).data;
   const {order,paths}=spec;
   const ids=Object.fromEntries(order.map((k,i)=>[k,i+1]));
   const labels=new Uint8Array(n);labels.fill(ids[spec.base||'torso']);
   const bg=surface(w,h);
   for(const [id,d] of Object.entries(paths)){
     ok(ids[id],'unexpected part '+id);
     bg.clearRect(0,0,w,h);bg.fill(new Path2D(d),'nonzero');
     const pix=bg.getImageData(0,0,w,h).data;
     for(let i=0;i<n;i++)if(pix[4*i+3]>=128)labels[i]=ids[id];
   }
   const queue=new Uint32Array(n),marked=new Uint8Array(n),cleanup=[];
   const adj=[-1,1,-w,w];
   // Remove isolated splinters at contour crossings before extending undercuts.
   // Detached wisps with no neighbouring material keep their original owner.
   for(let i=0;i<n;i++){
     if(marked[i]||rgba[i*4+3]<32)continue;
     const k=labels[i],touch=new Uint16Array(order.length+1);let head=0,last=1;
     marked[i]=1;queue[0]=i;let x=i%w,y=i/w|0;
     while(head<last){
       const j=queue[head++];x=Math.min(x,j%w);y=Math.min(y,j/w|0);
       for(const d of adj){
         const a=j+d;if(a<0||a>=n||rgba[a*4+3]<32||Math.abs(a%w-j%w)>1)continue;
         if(labels[a]!==k){touch[labels[a]]++;continue}
         if(!marked[a]){marked[a]=1;queue[last++]=a}
       }
     }
     const best=touch.indexOf(Math.max(...touch));
     if(last<(spec.splinter??1050)&&best&&touch[best]>5){
        if(last>26)cleanup.push([order[k-1],order[best-1],x,y,last]);
        for(let j=0;j<last;j++)labels[queue[j]]=best;
     }
   }
   const boxes=order.map(()=>[w,h,-1,-1,0]),dist=new Uint16Array(n);
   let pixels=0;
   for(let i=0;i<n;i++){
     const a=rgba[4*i+3],x=i%w,y=i/w|0;
     if(a<3){labels[i]=0;continue}
     const b=boxes[labels[i]-1];ok(b,'unlabelled pixel');
     if(a>150)dist[i]=Math.min(x===0||!y?0:Math.min(dist[i-1],dist[i-w]),125)+1;
     if(a<22)continue;
     b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);b[4]++;pixels++;
   }
   for(let i=n-1;i>=0;i--)if(dist[i])dist[i]=Math.min(dist[i],i%w===w-1||i+w>=n?1:Math.min(dist[i+1],dist[i+w])+1);
   const surfaces=[],pieces=[];let filled=0;
   const dirs=[-1,1,-w,w,-w-1,w+1,-w+1,w-1];
   const pathLen=new Int16Array(n),donor=new Int32Array(n);
   for(const [j,id]of order.entries()){
     const index=j+1,expand=spec.pad?.[id]??(j===0?66:j<3?49:24);
     const [xmin,ymin,xmax,ymax,count]=boxes[j];
     ok(count>60,'empty cut '+id);
     let x0=Math.max(0,xmin-16-expand),y0=Math.max(0,ymin-16-expand);
     let x1=Math.min(w,xmax+17+expand),y1=Math.min(h,ymax+17+expand);
     const covers=spec.covers?.[id]||[];
     if(covers.length){x0=0;x1=w;y0=0;y1=h}
     let head=0,last=0;
     const orig=surface(x1-x0,y1-y0),image=orig.createImageData(x1-x0,y1-y0),data=image.data;
     pathLen.fill(-1);
     const put=(i,m,fade=1,alpha=rgba[4*m+3])=>{
        const v=((i%w-x0)+((i/w|0)-y0)*image.width)*4;
        for(let k=0;k<3;k++)data[v+k]=rgba[4*m+k]*fade;
        data[v+3]=alpha;
     };
     let minX=w,minY=h,maxX=0,maxY=0,under=0;
     for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
       const i=x+w*y;
       if(labels[i]!==index)continue;
       put(i,i);
       minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
       if(!dist[i]||rgba[4*i+3]<200||!expand)continue;
       if(labels[i+1]===index&&labels[i-1]===index&&labels[i+w]===index&&labels[i-w]===index)continue;
       pathLen[i]=0;donor[i]=i;queue[last++]=i;
     }
     // Geodesic expansion into higher z-order material. Bound the extension by
     // coverage and by distance to open air to avoid a halo on the old silhouette.
     while(head<last){
       const i=queue[head++],d=pathLen[i]+1;if(d>expand)continue;
       for(const delta of dirs){
         const v=i+delta;
         if(v<0||v>=n||pathLen[v]>=0||labels[v]<=index||dist[v]<Math.min(18,1+d*.3))continue;
         const x=v%w,y=v/w|0;
         if(x<x0||x>=x1||y<y0||y>=y1||Math.abs(x-i%w)>1)continue;
         const owner=order[labels[v]-1];
         if(spec.skip?.[id]?.includes(owner))continue;
         if(id==='mantle'&&['armA','handA','armB','handB','bootA','bootB'].includes(owner))continue;
         if((id==='mantle'||id==='lining')&&owner==='apron'&&(y>spec.pins.apron[1]+(spec.seat??208)||d>36))continue;
         if(id==='mane'&&['skirt','apron','bootA','bootB','shinA','shinB'].includes(owner))continue;
         if((id==='skirt'||id==='torso')&&owner==='apron'&&v/w>spec.pins.apron[1]+122)continue;
         if(spec.keepAir?.[id]?.some(([l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b))continue;
         if(spec.clipPad?.[id]){
           const [l,t,r,b]=spec.clipPad[id];if(x<l||y<t||x>=r||y>=b)continue;
         }
         pathLen[v]=d;donor[v]=donor[i];queue[last++]=v;
         // Optional artist-selected in-surface donor patch for an occluded region.
         let source=donor[v],fade=1-.23*d/expand;
         for(const [l,t,r,b,dx,dy]of spec.underlay?.[id]||[]){
           const src=v+dx+dy*w;
           if(x>=l&&x<r&&y>=t&&y<b&&rgba[src*4+3]>248){source=src;fade=.985;break}
         }
         put(v,source,fade,255);
         if(source!==donor[v]&&d<24){
           const k=((x-x0)+(y-y0)*image.width)*4;const t=d/24;
           for(let j=0;j<3;j++)data[k+j]=data[k+j]*t+rgba[donor[v]*4+j]*(1-t);
         }
         filled++;under++;
         minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
       }
     }
     // Feather the hidden overlap only. The visible artist pixels and alpha
     // are untouched. The eye should not catch a hard block as a fist lifts.
     if(last&&expand>4){
       const temp=new Uint8ClampedArray(data.length),stride=4*image.width;
       const clip=(v)=>Math.max(0,Math.min(1,v));
       for(const r of [1,2,4,6]){
         temp.set(data);
         for(let idx=0;idx<last;idx++){
           const v=queue[idx],d=pathLen[v];if(d<1)continue;
           const x=v%w-x0,y=(v/w|0)-y0;
           if(x<r||x>=image.width-r||y<r||y>=image.height-r)continue;
           const k=4*(y*image.width+x),t=clip(d/(r*1.7))*.89;
           const sample=[k-4*r,k+4*r,k-r*stride,k+r*stride,k];
           let R=0,G=0,B=0,N=0;
           for(const i of sample)if(temp[i+3]>190){R+=temp[i];G+=temp[i+1];B+=temp[i+2];N++}
           if(!N)continue;
           data[k]=t*R/N+(1-t)*temp[k];data[k+1]=t*G/N+(1-t)*temp[k+1];data[k+2]=t*B/N+(1-t)*temp[k+2];
         }
       }
     }
     // A hand-drawn inner lining may continue behind several separate moving
     // parts. It only fills empty texels under solid foreground, including
     // under an arm where the topological flood above is deliberately limited.
     let lined=0;
     for(const [path,ink='#30151b',swatches=[]] of covers){
       bg.clearRect(0,0,w,h);
       if(Array.isArray(ink)){
         const [x0,y0,x1,y1,...stops]=ink,brush=bg.createLinearGradient(x0,y0,x1,y1);
         stops.forEach((s,i)=>brush.addColorStop(i/(stops.length-1),s));bg.fillStyle=brush;
       }else bg.fillStyle=ink;
       bg.fill(new Path2D(path));
       const cloth=bg.getImageData(0,0,w,h).data;
       for(let i=0;i<n;i++){
         if(labels[i]<=index||data[i*4+3]===255||rgba[i*4+3]<235||cloth[i*4+3]<3)continue;
         const x=i%w,y=i/w|0,off=4*i;
         for(let j=0;j<4;j++)data[off+j]=cloth[off+j];
         // Continue the grain of the same material onto the hidden side.
         // Reject samples from another slot (a palm on fur, skin on a cuff).
         for(const [dx,dy,t=.84] of swatches){
           const sx=x+dx,sy=y+dy,s=sy*w+sx;
           if(sx<0||sy<0||sx>=w||sy>=h||labels[s]!==index||rgba[4*s+3]<247)continue;
           for(let j=0;j<3;j++)data[off+j]=Math.round(data[off+j]*(1-t)+rgba[4*s+j]*t);
           break;
         }
         lined++;filled++;under++;
         minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
       }
     }
     orig.putImageData(image,0,0);
     const W=maxX-minX+1,H=maxY-minY+1;
     surfaces.push({id,canvas:orig.canvas,sx:minX-x0,sy:minY-y0,W,H,x:minX,y:minY,count,under,lined});
   }
   const limit=2048,gap=5;
   let left=gap,top=gap,line=0,width=0;
   for(const q of [...surfaces].sort((a,b)=>b.H-a.H)){
     if(left+q.W+gap>limit){top+=line+gap;left=gap;line=0}
     q.u=left;q.v=top;left+=q.W+gap;line=Math.max(line,q.H);width=Math.max(width,left);
   }
   const height=top+line+gap,atlas=surface(width,height);
   for(const q of surfaces){
     atlas.drawImage(q.canvas,q.sx,q.sy,q.W,q.H,q.u,q.v,q.W,q.H);
     pieces.push({id:q.id,rects:[[q.u,q.v,q.W,q.H,q.x,q.y]],count:q.count,under:q.under,lined:q.lined});
     q.canvas.width=0;
   }
   const proof=surface(w,h);
   for(let i=0;i<n;i++){
     if(!labels[i])continue;
     const k=labels[i],a=4*i,edge=labels[i+1]!==k||labels[i+w]!==k;
     for(let j=0;j<3;j++)rgba[a+j]=edge?255:rgba[a+j]*.47+(.5+.5*Math.cos(k*2.4+j*2.09))*129;
   }
   proof.putImageData(new ImageData(rgba,w,h),0,0);
   window.result=[atlas.canvas.toDataURL(),proof.canvas.toDataURL()];
   return {sizes:result.map(x=>x.length),width,height,pixels,filled,pieces,cleanup};
 };
}