// Decode a single WebP atlas. Only same-slot source pixels that were opaque
// in both images predict colour. All alpha bytes remain local to this page.
// A donor slot is never coded as a residual, so reads are nonrecursive.
async function restorePage(model,id,fetchRaw){
 const raw=await fetchRaw(id),refs=model.views[id].predict;
 if(!refs)return raw;
 const make=i=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);i.close?.();return g};
 const g=make(raw),copy=g.getImageData(0,0,g.canvas.width,g.canvas.height),dst=copy.data;
 for(const key of new Set(refs.map(r=>r[0]))){
   const src=make(await fetchRaw(key));
   for(const [k,slot,boxes] of refs)if(k===key){
     for(const [u,v,w,h,x,y] of boxes){
       const p=src.getImageData(x,y,w,h).data;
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

