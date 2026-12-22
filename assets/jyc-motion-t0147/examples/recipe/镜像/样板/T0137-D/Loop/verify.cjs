const I=require('../../tools/io.cjs'),path=require('node:path'),D='T0137-D/Loop/',read=n=>I.read(D+n),hash=n=>I.sha(D+n);
const q=read('review.json'),o=read('offline.json'),rig=read('rig/jyc-run.json'),stats=read('rig/stats.json');
const assert=(ok,m)=>{if(!ok)throw Error(m)},range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const play=range(57,74),rows=q.rows.filter(r=>r.f<75),source=q.tracked.source.filter(r=>r.f<75),low=q.inspection.lower.filter(r=>r.f<75),corner=q.tracked.source.at(-1);
const sum=x=>x.reduce((a,b)=>a+b,0),min=id=>Math.min(...rows.map(r=>r[id])),max=id=>Math.max(...rows.map(r=>r[id]));
const lost=s=>Object.entries(s.fixed).filter(([k,v])=>v.lost).map(([zone,v])=>({zone,pixels:v.lost}));
const names=['index.html','compare.png','detail.png','seam.png','run.mp4','compare.mp4','cycle.mp4','rig/jyc-run.json','rig/player.js','review.json','offline.json'];
const items=Object.fromEntries(names.map(n=>[n,{file:path.resolve(D+n),size:I.fs.statSync(D+n).size,sha256:hash(n)}]));
function checkVideo(name,frames,w,h){
 const v=JSON.parse(I.exec('ffprobe',['-count_frames','-select_streams','v:0','-show_entries','stream=codec_name,width,height,pix_fmt,r_frame_rate,duration,nb_read_frames','-of','json',D+name])).streams[0];
 assert(v.codec_name==='h264'&&v.pix_fmt==='yuv420p'&&v.r_frame_rate==='24/1'&&v.width===w&&v.height===h&&Number(v.nb_read_frames)===frames&&Math.abs(Number(v.duration)-frames/24)<1e-5,name);
 return v;
}
const video=[checkVideo('cycle.mp4',18,800,692),checkVideo('run.mp4',144,800,692),checkVideo('compare.mp4',216,864,1536)];
const decode=p=>I.exec('ffmpeg',['-xerror','-i',D+p,'-vf','scale=200:173','-pix_fmt','rgb24','-f','rawvideo','-']);
const one=decode('cycle.mp4'),eight=decode('run.mp4'),bytes=200*173*3;
assert(one.length===18*bytes&&eight.length===8*one.length,'length');
let largest=0;
for(let f=0;f<144;f++){
 let error=0;for(let k=0;k<bytes;k++)error+=Math.abs(one[f%18*bytes+k]-eight[f*bytes+k]);
 largest=Math.max(largest,error/bytes)
}
assert(largest<3,'repeat timing');
const gaps=play.map(f=>{let v=q.actual[f],n=q.actual[f===74?57:f+1];return {after:f,px:Math.max(...Object.keys(n).map(k=>Math.hypot(v[k][0]-n[k][0],v[k][1]-n[k][1])))}});
const active={range:[57,74],fps:24,duration:.75,frames:rows.length,poses:q.plan.keys,holds:q.geom.holds,slots:stats.slots,layers:stats.count,bindPoints:stats.bindPoints,textureBytes:stats.size,rgbaPagesMiB:+(stats.pixels/262144).toFixed(2),minBody:min('body'),minHead:min('head'),maxNeck:max('neck'),maxInternalJoint:max('joint'),maxExtra:max('extra'),fixedRegions:sum(source.map(r=>Object.keys(r.fixed).length)),fixedLost:source.flatMap(lost),lowerLost:sum(low.map(t=>t.total)),probes:sum(source.map(r=>r.hits.solid+r.hits.open)),failedProbes:source.flatMap(r=>r.bad),wholeMaskLossPx:[Math.min(...source.map(s=>s.lost)),Math.max(...source.map(s=>s.lost))],wholeMaskExcessPx:[Math.min(...source.map(s=>s.over)),Math.max(...source.map(s=>s.over))]};
const geom={samples:q.samples,anchorsMax:q.math,boundaryMax:q.boundary,minDet:q.minDet,straight:q.straight,failures:q.faults,contacts:q.inspection.contact};
const seam={actual75MatchesStart:q.identical,from74to57maxTravel:gaps.at(-1).px,reference75:q.rows.at(-1),lower: q.inspection.lower.at(-1),failedFixedRegions:lost(corner),probes:corner.bad};
const offline={test:o.pass,majorChanges:sum(o.ids.map(t=>t.major)),different:sum(o.ids.map(t=>t.different)),changedHalfAlpha:sum(o.halves.map(t=>t.diff)),network:o.network,errors:o.errors,desktopFps:o.control.hz,layouts:Object.keys(o.views),maxVideoMeanAbsError:largest};
const playbackChecks=rows.length===18&&rows.every(r=>r.pass)&&!active.fixedLost.length&&!active.failedProbes.length&&!active.lowerLost&&!geom.failures.length&&geom.contacts.pass&&q.identical&&q.geom.holds.every(t=>!t[2])&&o.pass&&o.hash===hash('index.html');
assert(playbackChecks,'playback gates');assert(hash('render/F75.png')===hash('render/F57.png'),'endpoint');assert(rig.take.keys.at(-1).pose==='57'&&Object.keys(rig.views).length===15,'plates');
const result={mode:'One authored B2 cycle. Shared registration points. No blind or new-action generalization claim.',active,geom,seam,offline,video,playbackChecks,fullComparisonIncludingSource75:q.pass,rawWarnings:{inspection:q.inspection.warnings,tracked:q.tracked.warnings},items};
I.write(D+'report.json',result);
console.log(JSON.stringify({active,offline,seam,html:hash('index.html').slice(0,8)}));
