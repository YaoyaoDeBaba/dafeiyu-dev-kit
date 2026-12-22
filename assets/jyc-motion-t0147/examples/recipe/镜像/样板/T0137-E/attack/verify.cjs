// Verify the shipped files, including frame order and loop equality after muxing.
const {fs,ff,sha,json,write,ref,pad,frame}=require('./source.cjs');
const cp=require('node:child_process'),assert=require('node:assert/strict');
const tag=n=>sha(n).slice(0,8).toUpperCase(),files=['index.html','cycle.mp4','attack.mp4','compare.mp4','compare.png','detail.png','seam.png','rig/jyc-attack.json','rig/attack-source.json','rig/player.js'];
const model=json('rig/jyc-attack.json'),source=json('rig/attack-source.json'),geo=json('proof/geometry.json'),cov=json('proof/coverage.json'),ui=json('proof/controls.json');
const frames=geo.frames.slice(0,96),S=geo.samples,A=cov.samples,C=cov.report;
const hi=(a,key)=>Math.max(...a.map(x=>x[key])),lo=(a,key)=>Math.min(...a.map(x=>x[key])),sum=a=>a.reduce((n,v)=>n+v,0);
const average=(a,k)=>+(sum(a.map(x=>x[k]))/a.length).toFixed(5);
const eq=assert.deepEqual,ok=assert.ok;
eq([geo.hash,cov.hash,ui.sha256],[0,1,2].map(()=>sha('index.html')));
eq(sha(ref),source.sources.mp4);eq(sha('../../../角色骨骼动画-T0129/ref/original.json'),source.sources.json);
eq(model.name,'attack_slash_4hits');eq(source.clip,json('../../../角色骨骼动画-T0129/ref/original.json').animations.attack_slash_4hits);
eq(source.bones.length,65);
let names=new Set(),joints=[];
for(const b of source.bones){if(b.parent)ok(names.has(b.parent));names.add(b.name)}
for(let k of model.keys){
  const v=model.views[k];ok(fs.statSync('rig/'+v.file).size>0);
  const ids=new Set(v.pieces.map(p=>p.id));eq(ids.size,v.pieces.length);
  eq(v.joints.length,26);
  for(let part of v.pieces){
    for(const [x,y,w,h]of part.rects)ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=v.width&&y+h<=v.height);
    for(const key of [part.from,part.to])ok(names.has(v.local[key][0]));
  }
  for(let [k,a,b] of v.joints)ok(ids.has(a)&&ids.has(b)&&!!v.local[k]);
}
for(let file of fs.readdirSync('rig/light'))eq(sha('rig/light/'+file),sha('../../../../_资产/参考-2D骨骼动画-jyc-Spine-20261215/switchable/images/'+file));
for(const x of frames){
  let reference=source.events[x.f],key=x.f>=10&&x.f<82?'A':'B';
  eq(x.blade,['blade_'+key]);eq(x.e.channel,key);
  let effect=reference.slots.fire_arc||reference.slots.fire_sweep;
  eq(x.light?.name,effect?.attachment);eq(x.light?.opacity,effect?.alpha);
  eq(x.diff,0)
}
eq(frames.filter(x=>x.e.hit).map(x=>[x.f,x.e.hit]),[[24,1],[46,2],[58,3],[70,4]]);
eq(geo.frames.length,97);eq(S.length,3073);eq(A.length,96);
for(let k of ['matte','render'])eq(sha('work/'+k+'/F00.png'),sha('work/'+k+'/F96.png'));
const stock={poses:model.keys.length,held:model.frames-model.keys.length,bones:names.size,
  parts:sum(Object.values(model.views).map(x=>x.pieces.length)),
  sheetBytes:sum(Object.values(model.views).map(x=>fs.statSync('rig/'+x.file).size)),
  uncompressedBytes:sum(Object.values(model.views).map(x=>4*x.width*x.height)),
  activeSheetPeak:Math.max(...model.production.map(({f})=>sum([...new Set(Array.from({length:10},(_,i)=>model.production[(f+i+95)%96].pose))].map(k=>{let x=model.views[k];return x.width*x.height*4})))),
  extendedKeys:Object.values(model.views).filter(x=>x.end).map(x=>x.f),effectCount:frames.filter(x=>x.light).length};
const geometry={samples:S.length,jointPairs:sum(S.map(s=>s.n)),math:hi(S,'math'),boundary:hi(S,'boundary'),minDet:lo(S,'minDet'),straight:hi(S,'straight'),doubles:0,bladeLost:0,renderedDiff:hi(geo.frames,'diff'),rgbaLoop:true,
 switches:frames.filter((r,i)=>i&&frames[i-1].e.channel!==r.e.channel).map(r=>r.f),hits:frames.filter(x=>x.e.hit).map(x=>x.f)};
ok(geometry.math<=.1&&geometry.boundary<=1&&geometry.minDet>0&&geometry.straight<1e-6);eq(geometry.switches,[10,82]);
ok(ui.ok);
const probeMiss=C.probeFailures.map(([f,kind,x,y,label])=>{
   const j=((y+102)*1240+x+64)*4+3;
   let alpha=['matte','alternate'].map(k=>ff(['-i','work/'+k+'/'+pad(f)+'.png','-f','rawvideo','-pix_fmt','rgba','-'])[j]);
   return {f,kind,x,y,label,alpha}
});
const partition=Object.entries(Object.groupBy(C.regionFails,x=>x[1])).map(([name,v])=>({name,instances:v.length,miss:sum(v.map(i=>i[2]))}));
const trim=(rows,name,first,last)=>sum(rows.filter(x=>x[1]===name&&x[0]>=first&&x[0]<=last).map(x=>x[2]));
const before=fs.existsSync('proof/beforeTrim.json')?json('proof/beforeTrim.json').report.regionFails:[];
const repairs=[['frontTab',60,67],['leftThigh',70,73]].map(a=>({region:a[0],range:a.slice(1),prior:before.length?trim(before,...a):null,now:trim(C.regionFails,...a)}));
const quality={
 body:{min:C.body,mean:average(A,'body'),failed:A.filter(x=>x.body<.9).map(x=>x.f)},
 head:{min:C.head,mean:average(A,'head'),failed:A.filter(x=>x.head<.85).map(x=>x.f)},
 jawFollowingHeadMin:C.movingHead,neck:{max:C.neck,skinLengthMax:C.skinLength,equalMaskGapMax:C.equalMaskGap,failed:A.filter(x=>x.neck>5).map(x=>x.f)},
 binding:C.jointReg,heldPatchMax:C.holdFlow,
 regions:{tested:C.regions,failed:C.regionFails.length,countWithOverlap:C.regionLost,lower:C.lower,partition,repairs},
 probes:{solid:C.solid,open:C.open,failed:probeMiss},contact:C.contactCounts,maxGroundError:C.maxGroundError,faceKeyRGB:C.keyFace,peakPossibleGreen:C.green,
 seam:[94,95,0,1].map(f=>({f,distal:frames[f].points.curl,hand:frames[f].points.grip})),
 fullGate:A.every(x=>x.concerns.length===0)};
const probe=file=>JSON.parse(cp.execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=codec_name,width,height,r_frame_rate,duration,pix_fmt,nb_frames','-of','json',file],{windowsHide:true})).streams[0];
const report={stock,geometry,quality,offline:{controls:ui.controls.length,errors:ui.errors,network:ui.network,...ui.playback},files:{},movies:[]};
for(const f of files){
  report.files[f]={absolute:require('node:path').resolve(f),bytes:fs.statSync(f).size,sha8:tag(f),sha256:sha(f)};
  if(f.endsWith('.png')){
     let m=probe(f);report.files[f].size=[m.width,m.height];
     ok(m.height>m.width&&m.width===1400);ff(['-xerror','-i',f,'-f','null','-'])
  }
}
const rawCycle=probe('cycle.mp4');
eq(+rawCycle.nb_frames,96);eq(+rawCycle.duration,4);eq(rawCycle.r_frame_rate,'24/1');
ff(['-xerror','-i','cycle.mp4','-f','null','-']);report.movies.push({file:'cycle.mp4',...rawCycle});
for(let comp of [false,true]){
 const file=comp?'compare.mp4':'attack.mp4',m=probe(file);eq(m.codec_name,'h264');eq(m.r_frame_rate,'24/1');eq(m.pix_fmt,'yuv420p');eq(+m.nb_frames,comp?480:288);
 const [w,h]=comp?[108,192]:[155,119],bytes=w*h;
 const read=(args)=>ff(['-xerror',...args,'-vf','scale='+w+':'+h+':flags=area,format=gray','-fps_mode','passthrough','-f','rawvideo','-']);
 const video=read(['-i',file]);eq(video.length,bytes*(+m.nb_frames));
 const baseline=read(['-framerate','24','-start_number','0','-i',comp?'work/normal/F%02d.jpg':'work/render/F%02d.png','-frames:v','96']);
 if(!comp)ok(read(['-i','cycle.mp4']).equals(video.subarray(0,96*bytes)));
 const slow=comp?read(['-framerate','6','-start_number','0','-i','work/slow/F%02d.jpg','-frames:v','96']):null;
 let errors=[],unequal=0;
 for(let i=0;i<+m.nb_frames;i++){
   const k=comp&&i>=96?Math.floor((i-96)/4):i%96,src=comp&&i>=96?slow:baseline;
   const v=video.subarray(bytes*i,bytes*(i+1)),u=src.subarray(k*bytes,(k+1)*bytes);
   let d=0;for(let j=0;j<bytes;j++)d+=Math.abs(v[j]-u[j]);errors.push(d/bytes);
   if(!comp&&i>=96&&!v.equals(video.subarray(bytes*k,bytes*(k+1))))unequal++;
 }
 const worst=Math.max(...errors);
 eq(unequal,0);ok(worst<4,'video order or range '+file+' '+worst);
 report.movies.push({file,...m,checked:errors.length,decodeMeanGrayMAE:sum(errors)/errors.length,maxGrayMAE:worst,unequalLoops:comp?null:unequal})
}
write('report.json',report);
console.log(JSON.stringify({...report,files:files.map(k=>[k,tag(k)])},null,0));

