'use strict';
// Preflight checks source labels and painted ownership before fitting.
// It never edits a recipe or alters the scoring thresholds.
const C=require('./core.cjs'),L=require('./layers.cjs');
function run(a,b,fileName='preflight'){
 const ctx=L.get(a,b),{cfg,recipe,dir}=ctx,W=cfg.width,H=cfg.height;
 const plan=C.json(C.p.join(dir,'sample.json')),results=[],totals={};
 for(let f=0;f<=cfg.frames;f++){
   const lab=recipe.label(f,{cfg}),raw=L.frame(ctx,f),row={f,invalid:[]};
   for(const k of ['solid','open'])for(const [x,y] of lab[k]||[]){
      const j=4*(y*W+x),yes=raw[j+1]-Math.max(raw[j],raw[j+2])<=(cfg.maskGreen??6);
      if(yes!==(k==='solid')){row.invalid.push([k,x,y]);const key=[k,x,y].join(':');totals[key]=(totals[key]||0)+1}
   }
   if(plan.keys.includes(f)){
     const {data}=L.key(ctx,f),owner=new Int16Array(W*H).fill(-1);
     const {points,parts,joints}=recipe.pose(f,{data,raw});
     for(const [i,q]of parts.entries())for(const poly of q.masks)L.polyMask(poly,W,H,k=>owner[k]=i);
     recipe.assign?.({f,points,parts,raw,data,owner});
     const wrong={},counts=new Uint32Array(parts.length);let missing=0;
     for(let i=0;i<W*H;i++)if(data[i*4+3]){
       if(owner[i]>=0){counts[owner[i]]++;continue}
       const x=i%W,y=Math.floor(i/W),id=(x>>5)*32+','+(y>>5)*32;
       const v=wrong[id]??=[0,x,y,x,y];v[0]++;v[1]=Math.min(v[1],x);v[2]=Math.min(v[2],y);v[3]=Math.max(v[3],x);v[4]=Math.max(v[4],y);missing++;
     }
     const under=[];
     for(const [at,u,v] of joints){
       let [x,y]=points[at].map(Math.round),val=data[(x+W*y)*4+3];
       if(val<128)under.push({at,u,v,x,y,val});
     }
     Object.assign(row,{missing,wrong,under,empty:parts.filter((q,i)=>!counts[i]).map(q=>q.id),pieces:parts.map((q,i)=>[q.id,counts[i]]),points})
   }
   results.push(row);
 }
 const summary={labelWarnings:totals,emptySlots:[...new Set(results.flatMap(v=>v.empty||[]))],unowned:results.reduce((s,r)=>s+(r.missing||0),0),under:[...new Set(results.flatMap(v=>(v.under||[]).map(z=>z.at)))]};
 C.write(C.p.join(dir,C.id(fileName)+'.json'),{summary,results});
 console.log(summary);
 if(summary.emptySlots.length||summary.unowned||Object.keys(totals).length||summary.under.length)process.exitCode=2
}
module.exports=run;
