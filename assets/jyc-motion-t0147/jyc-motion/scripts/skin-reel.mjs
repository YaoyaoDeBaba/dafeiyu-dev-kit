// Instrument the shipped page. Never use the artist's full pose as a runtime shortcut.
import {pathToFileURL} from 'node:url';
import C from './core.cjs';import W from './wardrobe.cjs';
const {fs,p,write,fresh,record,sha,assert,id}=C;
const frame=f=>'F'+String(f).padStart(2,'0')+'.png';
const asPNG=s=>Buffer.from(s.split(',')[1],'base64');
export default async function({call,ev,delay,network,errors}){
 const dir=W.batch(id(process.argv[3])),mode=id(process.argv[4]);
 const variant=mode==='plain'||mode==='shared',proof=fresh(p.join(dir,'proof',mode));
 const page=p.join(dir,...(variant?['post',mode]:[]),'index.html');
 await call('Page.navigate',{url:pathToFileURL(page).href});
 for(let i=0;i<300;i++){await delay(65);if(await ev('!!window.motion?.ready')||errors.length)break}
 assert(await ev('!!window.motion?.ready'),'motion did not load '+await ev("document.getElementById('loadnote')?.textContent"));
 const {start,n,views}=await ev('('+harness+')()');
 const refRoot=process.env.JYC_REFERENCE||[p.join(W.attack(),'work/matte'),C.full('examples/attack/frames/work/matte')].find(d=>fs.existsSync(p.join(d,frame(0))));
 const rows=[],end=n===96?n+1:n;
 assert(['look','quick','main','plain','shared'].includes(mode),'unknown proof mode');
 if(mode==='main')assert(refRoot&&fs.existsSync(p.join(refRoot,frame(start))),'missing independent reference PNGs');
 const sample=mode==='look',quick=mode==='quick',keep=!variant;
 const chosen=new Set([0,1,6,9,10,12,13,14,18,20,21,22,23,24,25,26,32,34,35,36,37,38,41,44,45,46,56,57,58,60,64,66,68,69,70,74,78,80,81,82,85,94,95,96]);
 for(let i=0;i<end;i++){
   const f=i+start;
   if(sample&&!chosen.has(f))continue;
   const detail=keep&&!quick&&!sample;
   const row=await ev('captureKey('+i+','+detail+','+detail+')');
   for(const [k,size]of Object.entries(row.bytes)){
     let data='';for(let j=0;j<size;j+=670000)data+=await ev('shots.'+k+'.slice('+j+','+(j+670000)+')');
     const bin=asPNG(data);row[k+'Hash']=C.crypto.createHash('sha256').update(bin).digest('hex');
     if(keep)write(p.join(proof,k,frame(f)),bin);
   }
   if(row.defaultHash&&refRoot)row.baseOK=sha(p.join(refRoot,frame(f)))===row.defaultHash;
   delete row.bytes;rows.push(row);
 }
 const shots=rows.filter(x=>x.f<=95);
 const summary={mode,start,n,views,frames:rows.length,network,errors,defaultMatches:rows.filter(r=>r.baseOK).length,hit:shots.filter(r=>r.e.hit).map(r=>r.f),activeLights:shots.filter(r=>r.light).length,
    single:shots.filter(r=>r.blades===1).length,wrap:n===96?rows[0].matteHash===rows.at(-1).matteHash:null,
    minArea:Math.min(...rows.map(r=>r.minArea)),maxWeld:Math.max(...rows.map(r=>r.residual)),maxStraight:Math.max(...rows.map(r=>r.straight)),clipped:shots.filter(r=>r.edges).map(r=>[r.f,r.edges])};
 if(variant){
    const original=C.json(p.join(dir,'proof/main/frames.json')).rows;
    summary.differences=rows.filter((r,i)=>r.matteHash!==original[i].matteHash).map(r=>r.f);
 }
 if(!quick&&!sample&&!variant){
   const geometry=await ev('scan()');write(p.join(proof,'geometry.json'),geometry);
   summary.checks=geometry.summary;
   const controls=await ev('testBones()');summary.controls=controls;
 }
 write(p.join(proof,'frames.json'),{page:record(page),summary,rows});
 console.log(JSON.stringify(summary));
 assert(!network.length&&!errors.length&&summary.minArea>0&&summary.wrap!==false&&summary.maxWeld<1e-6);
 assert(!rows.some(r=>r.baseOK===false),'default changed');
 if(variant)assert.equal(summary.differences.length,0,'codec mismatch');
}
function harness(){
 const M=motion,E=M.engine,S=E.cloth,B=E.base,start=M.model.first||0,n=M.model.frames,W=B.w,H=B.h;
 M.play(false);if(!M.transparent)document.getElementById('alpha').click();
 const ink=document.getElementById('ink'),ctx=ink.getContext('2d',{willReadFrequently:true});
 const make=()=>Object.assign(document.createElement('canvas'),{width:W,height:H}).getContext('2d',{willReadFrequently:true});
 const g=make(),tmp=make(),reference=make(),paper=paperStage(W/H);
 const url=g=>g.canvas.toDataURL();
 const delta=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 const getBounds=ctx=>{
    const px=ctx.getImageData(0,0,W,H).data;
    let minX=W,minY=H,maxX=0,maxY=0,pixels=0,edges=0;
    for(let j=3;j<px.length;j+=4)if(px[j]>100){
      const i=j>>2,x=i%W,y=i/W|0;pixels++;
      minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
      if(!x||x===W-1||!y||y===H-1)edges++;
    }
    return {bounds:[minX,minY,maxX,maxY],pixels,edges};
 };
 window.captureKey=async(i,detail,bones)=>{
   await M.seek(i);
   const z=E.pose(i%n),r=S.resolve(z),img=await E.page(z.key),j=r.joints;
   const clips=getBounds(ctx),out={f:i+start,key:z.key,view:r.a.view,e:z.e,light:B.lightKey(z),joints:j,offset:r.offset,blades:z.layers.filter(r=>r.id.startsWith('blade_')).length,...S.measure(z),...clips};
   window.shots={matte:url(ctx)};
   if(detail){
     out.mount={grip:r.grip,side:r.side,radius:r.a.radius,depth:r.a.steelBehind||'top',sideParts:r.pieces.length};
     reference.clearRect(0,0,W,H);E.draw(reference,img,z,{skin:false});shots.default=url(reference);
     g.drawImage(paper,0,0,W,H);E.shadow(g,z,true);g.drawImage(ink,0,0);shots.render=url(g);
     tmp.clearRect(0,0,W,H);E.draw(tmp,img,z,{skin:true,fx:false,excludeWeapon:true});
     out.body=getBounds(tmp);
     const rgba=tmp.getImageData(0,0,W,H).data;
     const probes={};
     for(const [k,[u,v]]of Object.entries(j)){
       if(!/^(neck|chin|belt|wrist.|elbow.|knee.|hip.|ankle.|grip.|shoulder.)$/.test(k))continue;
       if(k.endsWith('B')&&!r.m.handB&&/^(wrist|elbow|grip|shoulder)/.test(k))continue;
       if(!r.pieces.some(p=>p.id==='hand'+k.slice(-1))&&/^(wrist|elbow|grip|shoulder)/.test(k))continue;
       let best=99;
       for(let y=Math.round(v)-7;y<Math.round(v)+8;y++)for(let x=Math.round(u)-7;x<Math.round(u)+8;x++)if(rgba[(y*W+x)*4+3]>128)best=Math.min(best,Math.hypot(Math.max(0,Math.abs(x+.5-u)-.5),Math.max(0,Math.abs(y+.5-v)-.5)));
       probes[k]=+best.toFixed(3);
     }
     out.probes=probes;out.ground=r.a.feet.map(([u,v])=>{
       for(let y=Math.min(H-1,Math.round(v)+19);y>v-36;y--){
         let n=0;for(let x=Math.round(u)-49;x<Math.round(u)+50;x++)if(rgba[(y*W+x)*4+3]>=128)n++;
         if(n>=4)return {y,error:y-v}
       }return {y:null,error:99}
     });
     // A geometrically joined skeleton can still have disconnected armour.
     // Track the mask component which contains the belt separately from wisps.
     out.islands=islands(rgba,j.belt);
     if(bones){
       shots.body=url(tmp);
       tmp.clearRect(0,0,W,H);E.draw(tmp,img,z,{skin:true,bones:true});shots.bones=url(tmp);
     }
     tmp.clearRect(0,0,W,H);E.draw(tmp,img,z,{skin:true,solo:['sword']});
     out.weapon=getBounds(tmp);
     if(bones)shots.sword=url(tmp);
     // Independent A3 weapon draw. Register by grip only, use the unmodified A3
     // layer order, original trace, edge opacity and light artwork. The new
     // character masks out the old hand. Report differences, never call it identical.
     const layers=z.layers.filter(l=>/^(blade_|handle_|guard_|edge_|trace)/.test(l.id));
     reference.clearRect(0,0,W,H);
     reference.save();reference.translate(...r.offset);
     B.draw(reference,img,{...z,layers},E.lights,{vfx:'rig'});
     reference.restore();
     if(bones)shots.sourceSword=url(reference);
     const old=reference.getImageData(0,0,W,H).data,now=tmp.getImageData(0,0,W,H).data;
     let both=0,either=0,identical=0,omitted=0,added=0;
     for(let j=3;j<old.length;j+=4){
       const a=old[j]>=100,b=now[j]>=100;
       if(!a&&!b)continue;
       either++;
       if(a&&b){
         both++;
         if(old[j]===now[j]&&old[j-1]===now[j-1]&&old[j-2]===now[j-2]&&old[j-3]===now[j-3])identical++;
       }else if(a)omitted++;else added++;
     }
     out.swordAudit={parts:layers.map(l=>l.id),both,either,identical,omitted,added,iou:both/either};
     const [x,y]=r.grip,side=97,d=48,L=Math.round(x)-d,T=Math.round(y)-d;
     const mask=tmp.getImageData(L,T,side,side).data;
     let min=999,near=0;
     for(let v=0;v<side;v++)for(let u=0;u<side;u++){
       if(mask[4*(u+v*side)+3]<96)continue;
       const range=Math.hypot(u+L+.5-x,v+T+.5-y);
       if(range<min)min=range;
       if(range<=r.a.radius+12)near++;
     }
     out.weapon.clearance=+min.toFixed(3);out.weapon.atGrip=near;
   }
   out.bytes=Object.fromEntries(Object.entries(shots).map(([k,v])=>[k,v.length]));
   return out;
 };
 const queue=new Int32Array(W*H),alive=new Uint8Array(W*H);
 const islands=(rgba,[x,y])=>{
   for(let i=0;i<alive.length;i++)alive[i]=Number(rgba[4*i+3]>=120);
   const visit=start=>{
     let minX=W,minY=H,maxX=0,maxY=0,at=0,n=0;
     if(!alive[start])return [0];
     queue[n++]=start;alive[start]=0;
     while(at<n){
       const i=queue[at++],x=i%W,y=i/W|0;
       minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY);
       for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
         const j=i+dy*W+dx;
         if(alive[j]&&x+dx>=0&&x+dx<W){alive[j]=0;queue[n++]=j}
       }
     }
     return [n,minX,minY,maxX,maxY];
   };
   const main=visit(Math.floor(x)+Math.floor(y)*W),other=[];
   let pixels=0;
   for(let i=0;i<alive.length;i++)if(alive[i]){
     const obj=visit(i);pixels+=obj[0];if(obj[0]>20)other.push(obj)
   }
   return {main:main[0],pixels,other:other.sort((a,b)=>b[0]-a[0]).slice(0,8)};
 };
 window.scan=()=>{
    const rows=[];let welds=0,maxWeld=0,minArea=99,maxStraight=0;
    const end=n===96?n:n-1;
    for(let f=0;f<=end*32;f++){
      const z=E.pose((f/32)%n),m=S.measure(z);
      welds+=m.sockets;maxWeld=Math.max(maxWeld,m.residual);minArea=Math.min(minArea,m.minArea);maxStraight=Math.max(maxStraight,m.straight);
      rows.push([f/32+start,m.sockets,m.residual,m.minArea,m.straight]);
    }
    return {columns:['frame','sockets','jointError','minDet','maxLineError'],summary:{times:rows.length,welds,maxWeld,minArea,maxStraight},rows}
 };
 window.testBones=async()=>{
   await M.seek(24-start);const z=E.pose(24-start),page=await E.page(z.key);
   const draw=()=>{tmp.clearRect(0,0,W,H);E.draw(tmp,page,z,{skin:true,fx:false});return tmp.getImageData(0,0,W,H).data};
   const original=draw(),J=S.resolve(z).joints;
   const changed=()=>{const a=draw();let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==original[i]||a[i+1]!==original[i+1]||a[i+2]!==original[i+2]||a[i+3]!==original[i+3])n++;return n};
   const side=z.e.channel;
   S.tuning.turn['arm'+side]=12;
   const shifted=S.resolve(z).joints,armPixels=changed();delete S.tuning.turn['arm'+side];
   S.tuning.hidden.plateA=true;const hiddenPixels=changed();delete S.tuning.hidden.plateA;
   return {armPixels,gripDisplacement:delta(J['grip'+side],shifted['grip'+side]),headDisplacement:delta(J.chin,shifted.chin),bootDisplacement:delta(J.soleA,shifted.soleA),hiddenPixels,resetPixels:changed()};
 };
 return {start,n,views:Object.keys(M.model.skin.views).length};
}