import io from './io.cjs';import {rows} from './landmarks.cjs';import {uri} from './board.mjs';
import path from 'node:path';import {createRequire} from 'node:module';
const {fs,keys,file,write}=io;
function chin(r,d){
 const l=r.links.find(l=>l.slot==='face'&&r.active.face===l.name),[,X,Y]=d.slots.find(s=>s.name==='face').art[l.name].rect;
 const u=i=>2048*r.uvs[i]-X-250,v=i=>2048*r.uvs[i+1]-Y-437;
 for(let k=l.from;k<l.to;k+=3){
   let [a,b,c]=r.ids.slice(k,k+3).map(x=>3*x),h=u(b)*v(c)-u(c)*v(b),j=u(c)*v(a)-u(a)*v(c),q=u(a)*v(b)-u(b)*v(a);
   if(Math.min(h,j,q)<0&&Math.max(h,j,q)>0)continue;
   const p=i=>(h*r.vertices[a+i]+j*r.vertices[b+i]+q*r.vertices[c+i])/(h+j+q);
   return [580.89+p(0),783.73-p(1)]
 }
 throw Error('chin')
}
async function render(mark,f,url){
 const img=new Image;img.src=url;await img.decode();
 const c=document.createElement('canvas');c.width=1112;c.height=834;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
 const m=measurement(),ref=g.getImageData(0,0,c.width,c.height).data,A=m.mask(ref,true),base=m.neck(ref,A,mark.points.chin);
 const board=document.createElement('canvas');board.width=1728;board.height=1160;
 const p=board.getContext('2d');p.fillStyle='#101e25';p.fillRect(0,0,1728,1160);
 const label=(t,x,y,h=21,col='#f6eee0')=>{p.font='500 '+h+'px "Microsoft YaHei UI"';p.fillStyle=col;p.fillText(t,x,y)};
 label('F'+String(f).padStart(2,'0')+'    /    原片标注与旧版叠图',24,45,30,'#ffd596');
 label('实点为可见标记，空圈为推定。青色仅原片，朱红仅骨架。固定尺度，腰扣在 F0 对齐。',570,42,19);
 let result={f,base},store=[img];
 for(let i=0;i<2;i++){
   const page=window.old[i].canvas,stage=window.old[i].stage;
   let {r}=stage.draw(2,f,840/834,-24.89,12.73);
   if(stage.gl.getError())throw Error('GL');g.clearRect(0,0,1112,834);g.drawImage(page,0,0);
   const raw=g.getImageData(0,0,1112,834),B=m.mask(raw.data,false);
   let tag=['T0129','B1'][i],n=m.neck(raw.data,B,window.old[i].marks[f]);
   result[tag]={...m.compare(A,B),chin:window.old[i].marks[f],...n};
   let sheet=document.createElement('canvas');sheet.width=1112;sheet.height=834;
   const d=sheet.getContext('2d');d.fillStyle='#2a3b42';d.fillRect(0,0,1112,834);
   for(let k=0;k<A.length;k++){
     if(!A[k]&&!B[k])continue;
     if(A[k]!==B[k])raw.data.set(A[k]?[76,224,223,255]:[255,109,86,255],k*4);
     else for(let c=0;c<3;c++)raw.data[k*4+c]=Math.round((raw.data[k*4+c]+ref[k*4+c])/2)
   }
   d.putImageData(raw,0,0);store.push(sheet)
 }
 for(let [i,item] of store.entries()){
   let X=16+572*i;label(['原片    ·    '+mark.contact+'  支撑','T-0129    ·    原片叠图','T-0133 第一批    ·    原片叠图'][i],X,91);
   p.fillStyle='#425158';p.fillRect(X,108,552,600);p.drawImage(item,215,76,750,700,X,108,552,515.2);
   if(!i){
     for(let [name,[x,y]] of Object.entries(mark.points)){
       p.beginPath();p.arc(X+(x-215)*.736,108+(y-76)*.736,4,0,Math.PI*2);
       if(!mark.occluded.includes(name)){p.fillStyle='#4cffeb';p.fill()}
       p.strokeStyle=mark.occluded.includes(name)?'#ffbd71':'#14282b';p.lineWidth=1.5;p.stroke()
     }
   }
   let metrics=[base,result.T0129,result.B1][i];
   label('下巴下方空隙  '+metrics.gap+' px',X+16,654,22,'#ffe1b0');label(i?'主体 IoU  '+metrics.body+'    头颈肩  '+metrics.head:'原片坐标  1112 × 834',X+16,690,19);
   p.fillStyle='#2d4549';p.fillRect(X,725,552,385);p.drawImage(item,483,231,286,199,X,725,552,384);
 }
 label('T-0135     /     阶段 0          ·          D 组制作帧              H = 200 px',18,1143,16,'#a4bbc4');
 return [result,board.toDataURL().split(',')[1]]
}
export default async function({ev}){
 const wd=process.cwd(),dir=path.resolve('../角色骨骼动画-T0133-B1');
 const P=createRequire(import.meta.url)(dir+'/tools/pack.cjs');
 await ev(P.read('src/actor-rig.js')+'\n'+P.read('src/draw.js')+'\nwindow.old=[];true');
 process.chdir(wd);await ev(fs.readFileSync('src/metric.js','utf8')+'\ntrue');
 for(let name of ['baseline/','rig/']){
   const d=(()=>{process.chdir(dir);try{return P.pack(JSON.parse(fs.readFileSync(dir+'/'+name+'jyc.json')))}finally{process.chdir(wd)}})(),r=P.actorRig({...d,clip:d.animations.run_loop});
   const marks={};for(let f of keys){r.sample(f/24,false);marks[f]=chin(r,d)}
   let images=[uri(dir+'/rig/jyc1.png'),uri(dir+'/'+name+'jyc2.png')];
   await ev('(async()=>{const canvas=Object.assign(document.createElement("canvas"),{width:1112,height:834});const stage=await createStage(canvas,'+JSON.stringify(d)+','+JSON.stringify(images)+');window.old.push({canvas,stage,marks:'+JSON.stringify(marks)+'});return true})()')
 }
 let report=[];
 for(let f of keys){
   let [res,img]=await ev('('+render+')(...'+JSON.stringify([rows[f],f,uri('stage0/'+file(f))])+')');
   report.push(res);fs.writeFileSync('stage0/compare-'+file(f),Buffer.from(img,'base64'));
   console.log(f,'neck ref',res.base.middle,res.base.front,'gap ref/old/B1',res.base.gap,res.T0129.gap,res.B1.gap)
 }
 write('stage0/baselines.json',report);write('stage0/marks.json',rows);
 if(report.filter(o=>[0,8].includes(o.f)).some(o=>o.B1.gap<=o.T0129.gap||o.T0129.gap-o.base.gap<=5))throw Error('gauge failed')
}
