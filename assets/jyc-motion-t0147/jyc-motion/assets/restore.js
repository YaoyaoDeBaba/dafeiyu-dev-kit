// Decode a single WebP atlas. Only same-slot source pixels that were opaque
// in both images predict colour. All alpha bytes remain local to this page.
// A donor slot is never coded as a residual, so reads are nonrecursive.
async function restorePage(model,id,fetchRaw){
 if(model.schema==='jyc/2')return restoreSlots(model,String(id),fetchRaw);
 const raw=await fetchRaw(id),refs=model.views[id].predict;
 if(!refs)return raw;
 const make=i=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);i.close?.();return g};
 const g=make(raw),copy=g.getImageData(0,0,g.canvas.width,g.canvas.height),dst=copy.data;
 for(const key of new Set(refs.map(r=>r[0]))){
   const src=make(await fetchRaw(key));
   for(const [k,slot,boxes,exact] of refs)if(k===key){
     for(const [u,v,w,h,x,y] of boxes){
       const p=src.getImageData(x,y,w,h).data;
       if(exact){
         for(let j=0;j<h;j++)dst.set(p.subarray(j*w*4,(j+1)*w*4),4*((v+j)*g.canvas.width+u));
         continue;
       }
       for(let j=0,t=0;j<h;j++)for(let i=0,q=4*((v+j)*g.canvas.width+u);i<w;i++,q+=4,t+=4){
         if(p[t+3]!==255||dst[q+3]!==255)continue;
         for(let c=0;c<3;c++)dst[q+c]=(dst[q+c]+p[t+c])&255;
       }
     }
   }
   src.canvas.width=0;
 }
 g.putImageData(copy,0,0);
 return g.canvas
}

// Capture only the rectangles that are used as predictors. Each requested
// source page is decoded once per in-flight request. Do not pin the atlas set.
const donorSessions=new WeakMap();
function donorSession(model,fetchRaw){
 const requested=new Map(),pending=new Map(),cache=new Map();
 const budget=32*1024*1024;let bytes=0,peak=0,reads=0;
 const rect=(x,y,w,h)=>[x,y,w,h].join('/');
 for(const v of Object.values(model.views))for(const [base,slot,boxes]of v.predict||[]){
    const k=String(base);if(!requested.has(k))requested.set(k,new Map());
    for(const [,,w,h,x,y]of boxes)requested.get(k).set(rect(x,y,w,h),[x,y,w,h]);
 }
 const grab=key=>{
   key=String(key);
   if(pending.has(key))return pending.get(key);
   const job=(async()=>{
     reads++;
     const image=await fetchRaw(key);
     let g;
     if(image.getContext)g=image.getContext('2d',{willReadFrequently:true});
     else{
       const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
       g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);image.close?.()
     }
     let entry=cache.get(key);
     if(!entry&&requested.has(key)){
       entry={cells:new Map(),bytes:0};
       for(const [tag,[x,y,w,h]]of requested.get(key)){
         const v=g.getImageData(x,y,w,h).data;entry.cells.set(tag,v);entry.bytes+=v.byteLength
       }
       if(entry.bytes<=budget){
         while(bytes+entry.bytes>budget){
           const k=cache.keys().next().value;bytes-=cache.get(k).bytes;cache.delete(k)
         }
         cache.set(key,entry);bytes+=entry.bytes;peak=Math.max(peak,bytes)
       }
     }
     return {g,entry}
   })().finally(()=>pending.delete(key));
   pending.set(key,job);return job;
 };
 const donor=async key=>{
   key=String(key);
   if(cache.has(key)){const v=cache.get(key);cache.delete(key);cache.set(key,v);return v}
   return (await grab(key)).entry
 };
 return {grab,donor,rect,stats:()=>({bytes,peak,reads,budget})}
}
async function restoreSlots(model,id,fetchRaw){
 if(!donorSessions.has(model))donorSessions.set(model,donorSession(model,fetchRaw));
 const pool=donorSessions.get(model),refs=model.views[id].predict||[];
 const own=pool.grab(id);
 const wanted=[...new Set(refs.map(q=>String(q[0])))];
 const donors=new Map(await Promise.all(wanted.map(async key=>[key,await pool.donor(key)])));
 const {g}=await own;
 if(!refs.length)return g.canvas;
 // Restore only the non-overlapping target rectangles. The atlas encoder
 // allows direct copies for exact references and opaque RGB prediction elsewhere.
 for(const [key,slot,boxes,exact]of refs)for(const [u,v,w,h,x,y]of boxes){
   const src=donors.get(String(key)).cells.get(pool.rect(x,y,w,h));
   if(exact){g.putImageData(new ImageData(src,w,h),u,v);continue}
   const image=g.getImageData(u,v,w,h),dst=image.data;
   for(let i=0;i<dst.length;i+=4)if(src[i+3]===255&&dst[i+3]===255){
     dst[i]=(dst[i]+src[i])&255;dst[i+1]=(dst[i+1]+src[i+1])&255;dst[i+2]=(dst[i+2]+src[i+2])&255;
   }
   g.putImageData(image,u,v)
 }
 return g.canvas
}

