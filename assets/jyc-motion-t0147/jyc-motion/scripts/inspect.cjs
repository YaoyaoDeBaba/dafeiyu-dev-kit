'use strict';
// Attribute losses without changing the raw-film gate. Compare each integer
// exposure with a fresh, non-assembled keyed source, including held exposures.
const C=require('./core.cjs'), L=require('./layers.cjs');
const {assert,p,json,write}=C,{load}=require('../assets/pixels.cjs');
function inspect(a,b) {
 const ctx=L.get(a,b),{cfg,dir,output}=ctx;
 const coverage=json(p.join(output,'proof/coverage.json')),report=json(p.join(output,'report.json'));
 const {labels}=json(p.join(output,'proof/labels.json')),plan=json(p.join(dir,'sample.json'));
 C.verifyEntries(plan.inputs,p.join(dir,'recipe'));C.verifyEntries(report.files,output);
 const {width:W,bounds:[l,t,r,bottom]}=cfg,w=r-l,h=bottom-t;
 let first,prev;const rows=[],temporal=[],sum={},byRegion={};
 const perPixel=(m,i,n=1)=>m[i]=(m[i]||0)+n;
 const totals={regionLoss:0,byMatte:0,afterMatte:0,platePixelLoss:0,platePixelAdded:0,opaqueChanged:0,alphaChanged:0,alphaMax:0,opaqueN:0};
 function transition(u,v,i,j){
   let flip=0,diff=0,n=0;
   for(let q=0;q<u.length;q+=4){
     const a=u[q+3],b=v[q+3];if(!a&&!b)continue;n++;
     flip+=+(a>=128!==(b>=128));
     for(let k=0;k<3;k++)diff+=Math.abs(a*u[q+k]-b*v[q+k])/255;
     diff+=Math.abs(a-b);
   }
   temporal.push({from:i,to:j,union:n,maskFlip:flip/Math.max(n,1),mae:diff/Math.max(n*4,1)});
 }
 for(let f=0;f<cfg.frames;f++){
   const {raw,data}=L.key(ctx,f),m=load(p.join(output,'work/matte',L.pad(f)+'.png'));
   assert.equal(m.length,4*w*h);
   if(f)transition(prev,m,f-1,f);else first=m;prev=m;
   const v={f,source:cfg.start+f,authored:plan.keys.includes(f),...totals},lab=labels[f];
   const boxes=Object.entries(lab.regions),fg=new Uint8Array(raw.length/4);
   for(let y=t;y<bottom;y++)for(let x=l;x<r;x++){
     const i=y*W+x,q=4*i;fg[i]=+(raw[q+1]-Math.max(raw[q],raw[q+2])<=(cfg.maskGreen??6));
   }
   let lost=0;
   for(let y=t;y<bottom;y++)for(let x=l;x<r;x++){
     const i=y*W+x,q=4*i,k=4*((y-t)*w+x-l),s=data[q+3],d=m[k+3];
     if(s!==d){v.alphaChanged++;v.alphaMax=Math.max(v.alphaMax,Math.abs(s-d))}
     if(s>=128&&d<128)v.platePixelLoss++;
     if(s<128&&d>=128)v.platePixelAdded++;
     if(s===255){v.opaqueN++;if(data[q]!==m[k]||data[q+1]!==m[k+1]||data[q+2]!==m[k+2]||d!==255)v.opaqueChanged++}
     if(!fg[i]||d>=128||x<l+2||y<t+2||x>=r-2||y>=bottom-2)continue;
     let interior=true;
     for(let j=-2;j<=2&&interior;j++)for(let k=-2;k<=2;k++)if(!fg[i+j*W+k]){interior=false;break}
     if(!interior)continue;
     lost++;
     for(const [name,[x0,y0,x1,y1]]of boxes)if(x>=x0&&x<x1&&y>=y0&&y<y1){
       const reg=byRegion[name]??={raw:0,byMatte:0,afterMatte:0,minX:x,minY:y,maxX:x,maxY:y,peak:0,peakFrame:f};
       const stage=s<128?'byMatte':'afterMatte';reg.raw++;reg[stage]++;v[stage]++;v.regionLoss++;
       reg.minX=Math.min(x,reg.minX);reg.maxX=Math.max(x,reg.maxX);reg.minY=Math.min(y,reg.minY);reg.maxY=Math.max(y,reg.maxY);
       if(coverage[f].areas[name].lost>reg.peak){reg.peak=coverage[f].areas[name].lost;reg.peakFrame=f}
     }
   }
   assert.equal(lost,coverage[f].fullLost,'source mask mismatch '+f);
   assert.equal(v.regionLoss,coverage[f].core,'regional mismatch '+f);
   for(const key in totals)if(key==='alphaMax')sum[key]=Math.max(sum[key]||0,v[key]);else perPixel(sum,key,v[key]);
   rows.push(v)
 }
 transition(prev,first,rows.length-1,0);
 assert.equal(sum.regionLoss,report.image.coreWithOverlap);
 const seam=temporal.at(-1),max=(k,s)=>[...s].sort((a,b)=>b[k]-a[k])[0];
 const result={action:a,gate:report.artGate,notes:['5x5 source core, unchanged raw gate. Overlapping ROIs counted.','byMatte includes floor shadows, spill rejection and possible actual extraction losses.','afterMatte also includes intentional pose holds. RGB checked only for opaque matte pixels.','Frame indices are local. Separate end check stays in report.json.'],
   sum,byRegion,seam,largestMAE:max('mae',temporal),largestChange:max('maskFlip',temporal),rows,temporal};
 write(p.join(dir,'inspection.json'),result);console.log(JSON.stringify({sum,seam,max:result.largestMAE}));
}
module.exports=inspect;
