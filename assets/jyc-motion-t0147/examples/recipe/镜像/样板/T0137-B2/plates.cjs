// Generate only the registered donor plates and author-facing paths. No intermediary image input.
const I=require('../tools/io.cjs'),D='T0137-B2/',name=process.argv[2]||'event';
if(!['event','next'].includes(name))throw Error('event | next');
const B=D+name+'/',A='T0137-A/',reg=I.read(B+'plan.json'),old='T0137-B/';
if(I.fs.existsSync(B+'production.lock.json'))throw Error('keep sealed production');
for(let [file,h]of Object.entries(I.read(B+'split.lock.json').lock))if(I.sha(file)!==h)throw Error('frozen input changed: '+file);
const seen=name==='event',refs=Object.fromEntries([...reg.keys,...reg.holdout].map(f=>[f,(seen?old:B)+I.file(f)]));
const alignment=seen?I.read(old+'marks.json'):I.read(B+'author.json');
const data=Object.fromEntries(reg.keys.map(f=>[f,alignment[f]]));
if(!seen&&Object.keys(alignment).length!==reg.keys.length)throw Error('only registered donors may be annotated');
const actor=I.read(A+'character.json'),mat=I.read(A+'materials.json'),job=I.read(A+'job.json');
const add=([x,y],u,v)=>[x+u,y+v],mix=(a,b,t)=>a.map((v,i)=>Math.round(v*(1-t)+b[i]*t));
function poly(...ps){return 'M'+ps.map(p=>p.join(' ')).join('L')+'Z'}
function box(a,b,c,d){return 'M'+a+' '+b+'H'+c+'V'+d+'H'+a+'Z'}
function tube(a,b,r,s=r,pre=10,post=10){
 let [x,y]=[b[0]-a[0],b[1]-a[1]],d=Math.hypot(x,y);x/=d;y/=d;
 let at=(p,i,j)=>add(p,Math.round(x*i-y*j),Math.round(y*i+x*j));
 return poly(at(a,-pre,-r),at(b,post,-s),at(b,post,s),at(a,-pre,r))
}
function shoe(a,t){
 if(t[0]-a[0]<15)return tube(a,t,41,25,30,13);
 return box(a[0]-39,a[1]-17,t[0]+12,Math.min(751,Math.max(t[1]+19,a[1]+56)))
}
actor.rest=String(reg.keys[0]);actor.donors={};
// Long shins in profile use an axial transform. Keep their lateral scale and straight edges.
actor.planes=[];actor.buffers.registered=[552,560,405,110];mat.key.greenHigh=12;mat.fire.afterX=720;mat.key.shadowLow=10;mat.key.shadowHigh=29;
for(const [id,p]of Object.entries(actor.parts))if(id!=='hair'&&id!=='train'&&id!=='flap')p.mode='distance';
actor.parts.hair.mode='registered'; actor.parts.flap.mode='distance'; actor.parts.train.mode='distance';
actor.buffers.sections=[440,380,260,128,80];
Object.assign(actor.landmarks,{grip:['grip','grip'],wristB:['grip','farWrist'],elbowA:['cuff','elbow'],kneeB:['rearBoot','mouthB'],elbowB:['farCuff','farElbow'],shoulderB:['farGuard','farMount']});
mat.warmByTag={};mat.protected={head:[{}],guard:[{materials:['gold','ink']}],boot:[{materials:['gold','skin']}],rearBoot:[{materials:['gold','skin']}]};
mat.crop=[176,72,985,756];
const marks={};
function donor(f,a){
 const {chin,eye,ear,buckle:belt,shoulderA,elbowA:elbow,wristA:wrist,fist:palm,grip,kneeA,ankleA:ankle,toe,kneeB,ankleB,toeB,tail,tab,tip}=a;
 const x=chin[0],y=chin[1],dy=y-356,up=add(shoulderA,8,10),mount=up,
       horn=add(up,-12,-48),jaw=add(chin,-41,-18),nape=add(chin,-39,-3),
       farMount=data[f].occluded?.includes("shoulderB")?add(chin,-6,40):(a.shoulderB??add(chin,-6,40)),
       farElbow=(!data[f].occluded?.includes("elbowB")&&a.elbowB)||[Math.round((grip[0]+630)*.5),grip[1]-46],farWrist=a.wristB??add(grip,-9,-12),
       hip=add(belt,-64,57),hipB=add(belt,-17,53),mouth=mix(kneeA,hip,.13),mouthB=mix(kneeB,hipB,.10),
       tie=add(chin,-69,-200),curl=add([302,545],(tail[0]-378)*.5,dy*.75),chest=add(chin,-44,67);
 const points={belt,chest,mount,farMount,elbow,wrist,palm,farElbow,farWrist,grip,tip,hip,mouth,ankle,toe,hipB,mouthB,ankleB,toeB,tie,curl,chin,jaw,nape,tail,tab,horn};
 const cuts={},put=(k,path,landmarks)=>{cuts[k]={path,landmarks}};
 put('hair',poly([178,74],[646,74],add(tie,38,4),add(tie,-10,15),add(tie,-50,82),[525,326],[478,382],[448,492],[406,516],[368,524],[358,572],[286,583],[180,575]));
 put('head',poly([547,y-220],[782,y-222],[782,y+36],[669,y+34],[661,y+3],add(chin,-10,5),add(jaw,-25,3),[559,y+8],[511,y-33],[512,y-137]),{chin,eye,ear});
 put('throat',tube(jaw,nape,23,25,12,26));put('lapel',tube(nape,chest,32,41,13,13));
 put('chest',poly(add(mount,-17,-9),add(nape,-34,-11),add(nape,28,-11),add(farMount,22,32),add(belt,14,29),add(belt,-94,28),add(mount,-28,28)));
 put('sleeve',tube(mount,elbow,38,39,14,29));
 put('guard',poly(add(up,-60,23),add(up,-37,-31),add(up,-18,-57),add(up,29,-47),add(up,38,1),add(up,-2,32)),{shoulderA});
 put('cuff',tube(elbow,wrist,22,19,13,7));put('palm',tube(wrist,palm,19,23,5,23));
 put('farSleeve',tube(farMount,farElbow,25,20,25,13));put('farGuard',tube(farMount,farElbow,33,33,36,-4));
 put('farCuff',tube(farElbow,farWrist,29,25,16,16));put('pommel',tube(grip,tip,24,13,54,-260));
 put('grip',tube(farWrist,grip,12,19,6,16));
 put('blade',poly(add(grip,-17,29),add(grip,2,-17),add(grip,22,-52),[819,380],[982,445],[982,712],[842,692],[714,589],add(grip,-8,57)));
 put('waistA',poly(add(belt,10,-11),add(belt,3,42),add(hip,45,80),add(hip,-12,93),add(hip,-22,-28)));put('waistB',tube(belt,hipB,24,41,10,31));
 put('skirt',poly(add(belt,-130,42),add(belt,-104,-6),add(belt,-64,-37),add(belt,21,-21),add(belt,33,74),add(belt,-11,64),add(belt,-44,48),add(belt,-86,71),add(belt,-127,69)));
 put('train',poly([342,tail[1]-74],[444,tail[1]-115],add(hip,-48,-25),add(hip,40,-18),add(hip,41,56),add(hip,-18,84),[467,642],[429,614],add(tail,22,16),add(tail,-32,16)));
 put('flap',tube(add(belt,-16,16),tab,40,41,16,19));
 put('rearThigh',tube(hipB,mouthB,41,35,16,24));
 put('rearBoot',tube(mouthB,ankleB,39,27,21,10),{kneeB});
 put('rearSole',shoe(ankleB,toeB));
 put('thigh',tube(hip,mouth,35,29,13,15));
 put('boot',tube(mouth,ankle,40,27,17,13),{kneeA});
 put('sole',shoe(ankle,toe));
 // Preserve the actual fist only on its own moving layer. Treat the hidden textile as a separate material.
 const px=I.load(refs[f]);
 let runs='';
 for(let j=palm[1]-24;j<=palm[1]+21;j++){
   let left=1200,right=0;
   for(let i=palm[0]-25;i<=palm[0]+23;i++){
     let k=(j*1112+i)*4;
     if(px[k]>=130&&px[k+1]>70&&px[k]>px[k+1]+15&&px[k+2]>=px[k+1]-40&&Math.hypot(i-palm[0],j-palm[1])<=23){
       left=Math.min(left,i);right=Math.max(right,i)
     }
   }
   if(right>=left)runs+=box(left,j,right+1,j+1)
 }
 if(runs)for(let id of ['skirt','waistA','waistB','chest','flap','train','sleeve','thigh','cuff'])
    cuts[id].paint=[{path:runs,permit:runs,colors:['#1b1417','#4b3228','#22181c'],from:add(palm,0,-21),to:add(palm,0,19)}];
 const author=data[f];
 Object.assign(points,author.sockets);
 for(let [id,update]of Object.entries(author.cuts||{})){
   if(!cuts[id])throw Error('unknown part '+id);
   Object.assign(cuts[id],update)
 }
 const occluded=author.occluded??[];
 marks[f]={points:{...a,hipA:hip,hipB,elbowB:farElbow,shoulderB:farMount,wristB:farWrist},occluded};
 return {points,cuts,file:refs[f],mounts:author.mounts}
}
const keys=[];
for(let f of reg.keys){
 const source=data[f],a=source.points;
 for(let k of 'chin eye ear shoulderA elbowA wristA fist buckle grip kneeA ankleA toe kneeB ankleB toeB tail tab'.split(' ')){
   if(!Array.isArray(a[k])||a[k].length!==2||!a[k].every(Number.isFinite))throw Error('missing '+f+' '+k);
 }
 if(!seen){
    for(const k of ['shoulderB','elbowB','wristB'])if(!source.occluded?.includes(k)&&!a[k])throw Error('label or declare occluded: '+f+' '+k);
    if(typeof source.flapFront!=='boolean')throw Error('verify flap depth '+f);
    if(!a.tip)throw Error('weapon tip '+f)
 }
 if(!a.tip)a.tip=add(a.grip,263,180);
 const d=actor.donors[f]=donor(f,a);
 const order=[...actor.order],front=source.flapFront??(a.ankleA[0]<a.ankleB[0]&&a.tab[1]>a.buckle[1]+123);
 if(front){order.splice(order.indexOf('flap'),1);order.splice(order.indexOf('skirt'),0,'flap')}
 const key={at:f,pose:String(f),order,exposure:source.exposure};
 keys.push(key)
}
const take={id:name+'-b2',fps:24,keys};
Object.assign(job,{character:B+'character.json',materials:B+'materials.json',take:B+'take.json',mode:'holdout',holdout:reg.holdout,calibration:(seen?old:B)+'calibration.json',marks:(seen?old:B)+'marks.json',references:refs});
for(let [n,v]of Object.entries({character:actor,materials:mat,take,job,'key-labels':marks}))I.write(B+n+'.json',v)

