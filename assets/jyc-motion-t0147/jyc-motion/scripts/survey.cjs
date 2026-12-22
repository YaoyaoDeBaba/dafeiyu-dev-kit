'use strict';
// Compare repeated poses before committing the cycle window. Returns source
// diagnostics only. This command never adds curves or marker labels to a rig.
const C=require('./core.cjs'),L=require('./layers.cjs');
const {assert,id,fs,p,guard,full,read,json,sha,run,fresh,write,record}=C;
function survey(a,b){
 const cfg=json(full('projects/'+id(a)+'/survey.json')),input=guard(L.rawRoot(),p.resolve(L.rawRoot(),cfg.source)),dest=fresh(full('work/'+id(b)+'/'+a));
 const hash=sha(input);assert.equal(hash.toUpperCase(),cfg.sha256.toUpperCase());
 const {width:w,height:h,windows,first=0,last}=cfg,n=last-first+1;
 assert(n>0&&w*h*n*4<1.6e9);
 const buf=run('ffmpeg',['-v','error','-xerror','-i',input,'-vf','select=between(n\\,'+first+'\\,'+last+')','-fps_mode','passthrough','-frames:v',String(n),'-f','rawvideo','-pix_fmt','rgba','-'],dest,{encoding:null,maxBuffer:n*w*h*4+1e5});
 assert.equal(buf.length,w*h*n*4);
 const get=i=>buf.subarray(i*w*h*4,(i+1)*w*h*4);
 const crop=(data,r)=>{
  const [l,t,x1,y1]=r;let index=0;
  const out=new Uint8Array(Math.ceil((x1-l)/3)*Math.ceil((y1-t)/3)*3);
  for(let y=t;y<y1;y+=3)for(let x=l;x<x1;x+=3){
   const i=4*(y*w+x),R=data[i],G=data[i+1],B=data[i+2];
   if(G-Math.max(R,B)<=(cfg.maskGreen??6)){out[index]=1;out[index+1]=R;out[index+2]=G}
   index+=3;
  }
  return out
 };
 const measure=(u,v)=>{
   let both=0,union=0,d=0,ink=0;
   for(let i=0;i<u.length;i+=3){
    if(!u[i]&&!v[i])continue;
    if(u[i]&&v[i])both++;
    if(v[i]&&v[i+1]<75)ink++;
    union++;d+=u[i]&&v[i]?Math.abs(u[i+1]-v[i+1])+Math.abs(u[i+2]-v[i+2]):210;
   }
   return {iou:+(both/Math.max(union,1)).toFixed(4),mae:+(d/2/Math.max(union,1)).toFixed(3),ink};
 };
 const ids=Object.keys(windows),views=L.series(n).map(f=>Object.values(windows).map(r=>crop(get(f),r)));
 const pairs=(i,j)=>Object.fromEntries(ids.map((k,t)=>[k,measure(views[i][t],views[j][t])]));
 const adjacent=views.map((v,j)=>({f:j+first,...pairs(Math.max(0,j-1),j)})),lags=[];
 for(let k=cfg.minSpan||2;k<n;k++){
   const scores=[],all=[];
   for(let i=0;i+k<n;i++){
     const zones=pairs(i,i+k),score=ids.reduce((s,key)=>s+zones[key].mae*(cfg.weights?.[key]??1),0);
     all.push({start:first+i,end:first+i+k,score,zones});scores.push(score);
   }
   lags.push({k,mean:+(scores.reduce((s,v)=>s+v,0)/scores.length).toFixed(2),best:all.sort((a,b)=>a.score-b.score).slice(0,3)})
 }
 write(p.join(dest,'survey.json'),{cfg,adjacent,lags,source:record(input,L.rawRoot())});
 const best=[...lags].sort((a,b)=>a.mean-b.mean).slice(0,4);console.log(best.map(v=>[v.k,v.mean,v.best.map(z=>z.start).join(',')]));
}
module.exports=survey;
