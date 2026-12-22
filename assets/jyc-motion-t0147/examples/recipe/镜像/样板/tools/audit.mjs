import I from './io.cjs';import verify from './reveal.cjs';import {init,sample} from './poses.mjs';import {uri} from './board.mjs';
const {fs,write,read,file,sha,held,frames,keys}=I;
export default async function(o){
 verify();for(let [p,h]of Object.entries(read('validation/LABELS.json')))if(sha(p)!==h)throw Error(p);
 await init(o);await o.ev(o.read('src/inspect.js')+';true');
 let data={},marks={...read('stage0/marks.json'),...read('validation/marks.json')};
 const err=read('stage0/erratum.json');
 for(let f of [...held,...keys]){
   let dir=held.includes(f)?'validation/':'stage0/';
   let res=await o.ev('('+sample+')(...'+JSON.stringify([f,marks[f],uri(dir+file(f))])+')');
   const m=res.score,d=await o.ev('inspect(A,'+f+')');
   if(d.gl||m.gl||m.bad.length)throw Error('geometry/WebGL '+f);
   if(f===8){
     m.raw={ankleB:m.joints.ankleB,maxJoint:m.maxJoint,pass:m.pass};m.joints.ankleB=Math.hypot(...m.pose.ankleB.map((z,i)=>z-err.relabel[i]));m.maxJoint=Math.max(...Object.values(m.joints));m.pass=m.body>=.9&&m.head>=.85&&m.maxJoint<=8&&m.neckMax<=5
   }
   m.f=f;m.worst=Object.keys(m.joints).sort((a,b)=>m.joints[b]-m.joints[a])[0];
   Object.assign(m,d,{refContact:marks[f].contact});data[f]=m;
   fs.writeFileSync('stage2/'+file(f),Buffer.from(res.snap,'base64'));
   if(held.includes(f))fs.writeFileSync('stage2/detail-'+file(f),Buffer.from(res.detail,'base64'));
   console.log(f,m.body,m.head,m.maxJoint,m.worst,m.neckMax,d.leak,m.contact,m.refContact);
   if(f===held.at(-1)){
    const p='validation/first.json';
    if(!fs.existsSync(p))write(p,data);
    else if(JSON.stringify(data)!==JSON.stringify(read(p)))throw Error('First-run discrepancy')
   }
 }
 let evts=[];
 for(let side of ['A','B'])for(let edge of ['on','off']){
   function steps(k){return frames.slice(1).filter(i=>data[i][k].includes(side)===(edge==='on')&&data[i-1][k].includes(side)===(edge!=='on'))}
   let a=steps('refContact'),b=steps('contact');
   evts.push({side,edge,ref:a,out:b,pass:a.length===b.length&&a.every((x,j)=>Math.abs(x-b[j])<=1)})
 }
 marks[8].points.ankleB=err.relabel;
 for(let f of frames){
   let m=data[f],prev=data[f-1];m.extra=0;m.jumpees={};m.where='-';
   if(f)for(let name of Object.keys(m.joints)){
     if(!(name in prev.joints))continue;
     const shift=(a,b)=>Math.hypot(a[name][0]-b[name][0],a[name][1]-b[name][1]);
     let e=shift(m.pose,prev.pose)-shift(marks[f].points,marks[f-1].points);
     if(e>4)m.jumpees[name]=+e.toFixed(3);
     if(e>m.extra){m.extra=+e.toFixed(3);m.where=name}
   }
   m.staticPass=m.pass&&!m.leak;
   m.fail=[m.body<.9?'主体':'',m.head<.85?'头颈肩':'',m.maxJoint>8?'关节':'',m.neckMax>5?'颈长或下颌':'',m.leak?'越领':'',m.extra>4?'入帧位移':''].filter(Boolean);
   m.pass=!m.fail.length;m.rank=Math.max((1-m.body)*10,(1-m.head)/.15,m.maxJoint/8,m.neckMax/5,m.extra/4,m.leak?100:0)
 }
 write('validation/all.json',data);write('validation/contact.json',evts);write('validation/combined-marks.json',marks);
 const worst=frames.slice().sort((a,b)=>data[b].rank-data[a].rank).slice(0,5);
 const lines=['帧,类别,主体IoU,头颈肩IoU,全轮廓,下颌原,下颌D,下颌差,中原,中D,中差,前原,前D,前差,越领px2,可见点最大差,部位,未勘误关节差,多出位移,入帧部位,原片着地,D着地,近靴底,远靴底,单帧通过,含入帧通过,超限,最差项倍数'];
 for(let [file,ids]of Object.entries({holdout:held,all:frames,worst})){
   let csv=ids.map(f=>{let m=data[f];return ['F'+f,keys.includes(f)?'制作':'留出',m.body,m.head,m.full,...['gap','middle','front'].flatMap(k=>[m.ref[k],m.out[k],m.error[k]]),m.leak,m.maxJoint,m.worst,m.raw?.maxJoint??m.maxJoint,m.extra,m.where,m.refContact,m.contact,m.bottom.A,m.bottom.B,+m.staticPass,+m.pass,m.fail.join('/'),m.rank.toFixed(3)].join(',')});
   fs.writeFileSync('validation/'+file+'.csv','\ufeff'+[...lines,...csv].join('\r\n')+'\r\n')
 }
 console.log('worst',worst,'events',evts);console.log('static,temporal',held.filter(f=>data[f].staticPass),held.filter(f=>data[f].pass));
}
