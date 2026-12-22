// Camera coordinates, no resizing or registration of the rendered output.
// The locked B2 body/head, neck rays, green difference and 5x5 erosion are
// retained. Add upper-body/arm test regions for alternating grip and high cuts.
const {frame,ff,json,write,fs,pad,W,H,N,sha}=require('./source.cjs');
const M=require('../../src/metric.js');
const metric=M,rig=json('rig/jyc-attack.json'),geo=json('proof/geometry.json'),guide=json('work/fit.json');
if(geo.hash!==sha('index.html'))throw Error('stale captures');
const R=(x)=>Math.round(x*1e5)/1e5,dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const names=['head','neck','rightArm','rightHand','leftArm','leftHand','torso','waist','rightThigh','leftThigh','rightShin','leftShin','rightFoot','leftFoot','rearHem','frontTab'];
const norm=(x,y,a,b)=>{let p=x-a[0],q=y-a[1],i=b[0]-a[0],j=b[1]-a[1],t=Math.max(0,Math.min(1,(i*p+j*q)/(i*i+j*j||1)));return (p-t*i)**2+(q-t*j)**2};
const maskRGB=(p,i)=>+(p[i*4+1]-Math.max(p[i*4],p[i*4+2])<=6);
const load=(f,folder='matte')=>ff(['-i','work/'+folder+'/'+pad(f)+'.png','-vf','crop=1112:834:64:102','-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-']);
const samples=[],flags=[];let first=null,last;
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const core=(s,i,x)=>{if(x<2||x>=W-2)return false;for(let y=i-2*W;y<=i+2*W;y+=W)for(let x=y-2;x<=y+2;x++)if(!s[x])return false;return true};
const comp=(k,r)=>{if(!r.length)return null;const xs=r.map(i=>i%W),ys=r.map(i=>i/W|0);
  return [k,r.length,Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]};
function foot(p,b,ref){
 const result={};
 for(const l of ['A','B']){
   const [x]=b['ankle'+l],tx=b['toe'+l][0],center=Math.round((x+tx)/2);
   let rows=[];
   for(let y=729;y<779;y++){
     let n=0;
     for(let u=center-23;u<center+24;u++){let i=4*(y*W+u);
       if(p[i+3]>=128&&p[i+1]<54&&p[i+1]<p[i]+4&&p[i]<119)n++}
     if(n>=6)rows.push(y)
   }
   const bottom=rows.at(-1);
   result[l]={bottom,contact:Number.isFinite(bottom)&&bottom>=(l==='A'?761:752)}
 }
 return result
}
function track(src,target,x,y){
 // Read only the source film. Estimate residual motion on held exposures, with
 // small displacement preferred when an image patch lacks detail.
 let best=Infinity,u=0,v=0;
 for(let dy=-10;dy<=10;dy++)for(let dx=-10;dx<=10;dx++){
   let score=(dx*dx+dy*dy)*12;
   for(let oy=-12;oy<=12;oy+=3)for(let ox=-12;ox<=12;ox+=3){
     let j=((y+oy)*W+x+ox)*4,z=j+4*(dy*W+dx);
     score+=Math.abs(src[j]-target[z])+Math.abs(src[j+1]-target[z+1])+Math.abs(src[j+2]-target[z+2]);
   }
   if(score<best){best=score;u=dx;v=dy}
 }
 return [u,v]
}
for(let f=0;f<96;f++){
 const raw=frame(f),res=load(f),z=geo.frames[f],b=z.points,donor=rig.production[f].pose,g=guide[donor],p=g.points;
 if(!f)first=res;
 const real=donor===f?raw:frame(donor),anchor={},shift={};
 for(let k of ['chin','ear','eye','belt','shoulderA','elbowA','wristA','palmA','shoulderB','elbowB','wristB','palmB','kneeA','kneeB','ankleA','ankleB','toeA','toeB']){
   if(g.hidden.includes(k))continue;
   const off=donor===f?[0,0]:track(real,raw,...p[k].map(Math.round));
   anchor[k]=R(dist(b[k],p[k]));shift[k]=R(dist(b[k],p[k].map((v,j)=>v+off[j])));
 }
 const markerMax=Math.max(...Object.values(anchor)),heldMax=Math.max(...Object.values(shift));
 let maskR=metric.mask(raw,true),maskO=metric.mask(res,false),iou=metric.compare(maskR,maskO);
 const a=metric.neck(raw,maskR,p.chin),d=metric.neck(res,maskO,b.chin);
 const neck=metric.score(raw,res,{points:{chin:p.chin},occluded:metric.joints},{chin:b.chin});
 // Additional checks only. Keep raw B2 measurements intact. The source is an
 // opaque green plate with dark gradients, so also compare both alpha silhouettes.
 const plate=Buffer.from(raw);
 for(let i=0;i<N;i++)if(!maskR[i])plate[i*4+3]=0;
 const untinted=metric.neck(plate,maskR,p.chin);
 const gapDelta=Math.abs(untinted.gap-d.gap);
 const skinDelta=Math.max(Math.abs(a.front-d.front),Math.abs(a.middle-d.middle));
 const film=z.e.arc||z.e.sweep?load(f,'alternate'):res;
 const alt=film===res?maskO:metric.mask(film,false);
 const donorTrailIoU=metric.compare(maskR,alt);
 const areas=[
   ['ear','eye',51],['nape','collar',17],['shoulderA','elbowA',23],['wristA','palmA',15],
   ['shoulderB','elbowB',23],['wristB','palmB',15],['chest','belt',32],['belt','waist',48],
   ['hipA','kneeA',23],['hipB','kneeB',23],['kneeA','ankleA',20],['kneeB','ankleB',20],
   ['ankleA','toeA',17],['ankleB','toeB',17],['hipA','hem',23],['belt','flap',23]
 ].map(([i,j,r],n)=>[names[n],p[i],p[j],r*r]);
 const losses=Object.fromEntries(names.map(k=>[k,[]]));
 let altCoreMiss=0,unlitMiss=0,fg=0,fullLost=0,fullMore=0,lower=0,solid=0,open=0,failed=[],sampledFace=0,faceExact=0,neckArea=[0,0],green=0;
 const [cx,cy]=p.chin,skinSamples=[];
 for(let y=48;y<773;y++)for(let x=150,i=y*W+150;x<1012;x++,i++){
   const t=maskR[i],o=maskO[i];
   if(x>=cx-174&&x<cx+93&&y>=cy-225&&y<cy+88){neckArea[0]+=t&o;neckArea[1]+=t|o}
   if(t&&core(maskR,i,x)){
      fg++;
      if(!alt[i])altCoreMiss++;
      if(!o&&alt[i]&&raw[4*i+2]>94&&raw[4*i]>140&&raw[4*i+2]*1.32>raw[4*i+1]&&y>535&&x>550&&x<734)unlitMiss++;
   }
   if(o&&res[4*i+1]>Math.max(res[4*i],res[4*i+2])+6)green++;
   if(t===o)continue;
   if(t&&core(maskR,i,x)){
     fullLost++;
     if(x>=354&&x<=725&&y>=470&&y<=742)lower++;
     for(let [name,u,v,r]of areas)if(norm(x,y,u,v)<=r)losses[name].push(i)
   }else if(!t&&core(maskO,i,x))fullMore++;
 }
 for(const [name,u,v]of areas){
    let valid=0;
    for(let t of [.1,.5,.9]){
       let x=Math.round(u[0]+(v[0]-u[0])*t),y=Math.round(u[1]+(v[1]-u[1])*t);
       const i=y*W+x;
       if(!core(maskR,i,x))continue;
       valid++;solid++;if(!maskO[i])failed.push([name,x,y,'solid'])
    }
 }
 // Transparent probes around the space between and to either side of the boots.
 for(let x of [329,360,490,536,575,733,748])for(let y of [690,719,739]){
    let i=y*W+x,j=4*i;
    if(maskR[i]||raw[j+1]-Math.max(raw[j],raw[j+2])<26)continue;
    open++;if(maskO[i])failed.push(['space',x,y,'open'])
 }
 for(let y=Math.round(cy)-82;y<cy-18;y++)for(let x=Math.round(cx)-46;x<cx+23;x++){
    let i=y*W+x,k=i*4;
    if(!maskR[i]||raw[k]<55||raw[k]-raw[k+1]<8||res[k+3]<245)continue;
    sampledFace++;let dd=Math.max(...[0,1,2].map(j=>Math.abs(raw[k+j]-res[k+j])));if(dd===0)faceExact++;
 }
 const dropped=Object.entries(losses).filter(([k,v])=>v.length).map(([k,v])=>comp(k,v));
 let ref=foot(raw,p,true),out=foot(res,b,false);
 const feet=Object.fromEntries(['A','B'].map(l=>[l,{source:ref[l],render:out[l],error:Math.abs(ref[l].bottom-out[l].bottom)}]));
 const concerns=[];
 if(iou.body<.90||iou.head<.85||markerMax>8||heldMax>8||neck.neckMax>5)concerns.push('shape');
 if(dropped.length)concerns.push('regions');
 if(lower)concerns.push('lower');
 if(failed.length)concerns.push('probes');
 if(![...Object.values(feet)].every(v=>v.source.contact===v.render.contact))concerns.push('contact');
 if(z.blade.length!==1||z.blade[0]!=='blade_'+z.e.channel)concerns.push('blade');
 if(concerns.length)flags.push([f,concerns.join('/')]);
 samples.push({f,donor,...iou,gapDelta,skinDelta,donorTrailIoU,altCoreMiss,unlitMiss,fg,movingHead:R(neckArea[0]/neckArea[1]),neck:neck.neckMax,rays:[a,d],markerMax,heldMax,shift,dropped,lower,fullLost,fullMore,failed,solid,open,feet,green,sampledFace,faceExact,concerns});
 last=res;
}
const sumKey=k=>sum(samples.map(r=>r[k])),min=k=>Math.min(...samples.map(r=>r[k])),max=k=>Math.max(...samples.map(r=>r[k]));
const regionFails=samples.flatMap(r=>r.dropped.map(t=>[r.f,...t]));
const report={sampleCount:samples.length,body:min('body'),head:min('head'),movingHead:min('movingHead'),neck:max('neck'),equalMaskGap:max("gapDelta"),skinLength:max("skinDelta"),jointReg:max('markerMax'),holdFlow:max('heldMax'),regions:96*names.length,regionFails,regionLost:sum(regionFails.map(x=>x[2])),lower:sumKey('lower'),solid:sumKey('solid'),open:sumKey('open'),probeFailures:samples.flatMap(r=>r.failed.map(x=>[r.f,...x])),maxGroundError:Math.max(...samples.flatMap(v=>[v.feet.A.error,v.feet.B.error])),contactCounts:['A','B'].map(k=>[samples.filter(v=>v.feet[k].source.contact).length,samples.filter(v=>v.feet[k].render.contact).length]),keyFace:[sum(samples.filter(v=>v.donor===v.f).map(v=>v.faceExact)),sum(samples.filter(v=>v.donor===v.f).map(v=>v.sampledFace))],wholeLost:[min('fullLost'),max('fullLost')],wholeExtra:[min('fullMore'),max('fullMore')],green:max('green'),flags};
write('proof/coverage.json',{hash:geo.hash,report,samples});
console.log(JSON.stringify({...report,regionFails:regionFails.slice(0,14),flags:flags.slice(0,12),probeFailures:report.probeFailures.slice(0,7)}));

