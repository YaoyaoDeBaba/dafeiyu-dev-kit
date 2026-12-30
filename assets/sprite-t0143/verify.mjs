// Validate the deliverable on disk. No original video or live editor is
// necessary for file/hash/coordinate checks. Deep mode rerenders every cell.
import path from 'node:path';
import {json,sha,ensure,inventory,local,nameSafe,round,stats,writeJson,sum,hashFile} from './lib/base.mjs';
import {read,cell,alphaSummary} from './lib/pixels.mjs';
import {alpha,bounds,edgeContact} from './lib/masks.mjs';
import {buildLayout,sampler,frameName,nativeName,limitRinging} from './export.mjs';
import {decisionTrace} from './timeline.mjs';

const check=(condition,message)=>ensure(condition,message,'VERIFY');
const same=(a,b,msg)=>check(JSON.stringify(a)===JSON.stringify(b),msg);
const close=(a,b,tolerance=1e-6)=>Math.abs(a-b)<=tolerance;
export function seal(out,kind='run'){
  const files=inventory(local(out));
  check(!files.some(x=>x.file==='manifest.json'),'Already sealed');
  const data={format:'sprite-T0143-v1',kind,treeSHA256:sha(JSON.stringify(files)),files};
  writeJson(path.join(out,'manifest.json'),data);
  return data;
}
export function checkSeal(out){
  const dir=local(out);
  const list=json(local(path.join(dir,'manifest.json')));
  check(list.format==='sprite-T0143-v1'&&Array.isArray(list.files),'Unknown manifest');
  check(sha(JSON.stringify(list.files))===list.treeSHA256,'Manifest index SHA mismatch');
  const all=inventory(dir).filter(x=>x.file!=='manifest.json'),index=new Map(all.map(v=>[v.file,v]));
  for(const file of list.files){
    const actual=index.get(file.file);
    check(actual&&actual.bytes===file.bytes&&actual.sha256===file.sha256,'Missing or changed file: '+file.file);
  }
  same(all,list.files,'Unexpected files or duplicate manifest entries');
  return list;
}
export function validateContract(meta,sheet,plan){
  const {cols,rows,frameCount,cellWidth:w,cellHeight:h,anchorX:x,anchorY:y}=meta;
  check([cols,rows,frameCount,w,h].every(v=>Number.isInteger(v)&&v>=1),'Bad dimensions');
  check(cols*rows===frameCount&&cols===6&&frameCount===plan.selected.count,'Require complete six-column grid');
  check(sheet.width===cols*w&&sheet.height===rows*h,'PNG dimensions disagree with metadata');
  check(w<=2048&&h<=2048,'An individual frame exceeds 2048');
  check([x,y].every(v=>v>=0&&v<=1&&Number.isFinite(v)&&close(v*100,Math.round(v*100))),'Unstable 0.01 slider anchor');
  check(meta.frameRate===24&&meta.fps===24&&plan.fps===24,'Expected frameRate and fps of 24');
  check(meta.loop===(plan.mode==='loop')&&(!meta.loop||plan.loop?.valid===true),'Invalid loop contract');
}
export function validateMap(map,plan,source){
  const s=plan.selected;
  check(Array.isArray(map)&&map.length===s.count&&s.count===s.source.length&&s.pts.length===s.count,'Map length mismatch');
  map.forEach((m,i)=>{
    check(Number.isInteger(m.source)&&m.source===s.source[i]&&m.source>=0&&m.source<source.n,'Source index mismatch '+i);
    check(m.output===i&&m.row===Math.floor(i/6)&&m.col===i%6&&close(m.time,i/24),'Wrong cell order '+i);
    check(m.pts===source.pts[m.source]&&s.pts[i]===m.pts,'PTS mismatch '+i);
    check(!i||m.source>map[i-1].source&&m.pts>map[i-1].pts,'Reversal or duplicate source frame '+i);
  });
  check(map[0].source===plan.range.first&&map.at(-1).source===plan.range.last,'Incomplete chosen interval');
  check(plan.explicitEvents.every(i=>s.source.includes(i)),'Missing requested event');
  check((plan.excluded??[]).every(i=>!s.source.includes(i)),'Excluded input in output');
  check((plan.avoided??[]).every(i=>!s.source.includes(i)&&plan.motion.some(m=>m.index===i)),'Avoided image selected or lost its time');
  if(plan.loop?.valid)check(map.at(-1).source<plan.loop.excludedReturn,'Repeated loop endpoint');
}
function verifyAnchor(layout,cal,meta){
  const a=cal.source,t=layout.transform;
  const x=(a.x*t.sx+t.tx),y=(a.y*t.sy+t.ty);
  const dx=Math.abs(x-meta.anchorX*meta.cellWidth),dy=Math.abs(y-(1-meta.anchorY)*meta.cellHeight);
  check(dx<=.00001&&dy<=.00001,'Anchor changed during crop or export');
  check(close(t.sx,t.sy)&&close(t.sy*a.heightPx,cal.target.heightPx)&&t.sx<=1.000001,'Scale mismatch');
  return {x:round(x),y:round(y),error:[round(dx,7),round(dy,7)],height:round(t.sy*a.heightPx)};
}
function checkPixels(im) {
  const a=im.rgba;
  let green=0,hidden=0,soft=0;
  for(let i=0;i<a.length;i+=4){
    if(a[i+3]===0){
      if(a[i]||a[i+1]||a[i+2])hidden++;
    }else{
      if(a[i+3]>15&&a[i+1]>Math.max(a[i],a[i+2])+8)green++;
      if(a[i+3]<250)soft++;
    }
  }
  return {green,hidden,soft};
}
export async function verifyRun(folder,{sealed=true,deep=false}={}){
  const dir=local(folder),f=name=>local(path.join(dir,name)),get=name=>json(f(name));
  const manifest=sealed?checkSeal(dir):null;
  if(manifest)check(manifest.kind==='run','Expected run folder, found '+manifest.kind);
  const job=get('job.json'),source=get('source.json'),plan=get('plan.json'),cal=get('calibration.json'),layout=get('layout.json');
  const reports=get('clean.json'),map=get('map.json'),name=nameSafe(job.name);
  let audit;
  if(job.refine?.diff){
    const a=get('matte/audit.json');
    check(a.schema==='sprite-matte-1'&&a.width===source.width&&a.height===source.height&&a.sourceSHA256===source.sha256,'Wrong matte audit source');
    same(a.frames.map(r=>r.i),job.refine.diff,'Wrong matte audit frames');
    audit=new Map(a.frames.map(r=>[r.i,r]));
  }
  const stem='sheet/'+name+'_6x'+(plan.selected.count/6),meta=get(stem+'.meta.json');
  const sheet=await read(f(stem+'.png'));
  validateContract(meta,sheet,plan);validateMap(map,plan,source);
  same(job.exclude??[],plan.excluded??[],'Excluded inputs differ from job');
  same(job.avoid??[],plan.avoided??[],'Avoided inputs differ from job');
  same(job.events??[],plan.explicitEvents,'Locked inputs differ from job');
  check(!!job.review===!!plan.reviewed,'Review flag mismatch');
  if(job.review)same(get('trace.json'),decisionTrace(job,plan,source),'Source or decision trace mismatch');
  check(meta.name===job.name&&source.sha256===job.sourceSHA256&&plan.mode===job.mode,'Unrelated run data');
  check(meta.scale===cal.target.percent&&meta.sourceName===source.name&&meta.sourceKind==='video','Source/scale mismatch');
  check(reports.length===map.length,'Missing segmentation measurements');
  same(layout,buildLayout(reports.map(r=>r.box),cal,job),'Layout does not follow the union of all visible pixels');
  const anchor=verifyAnchor(layout,cal,meta);
  const render=deep?sampler(source.width,source.height,meta.cellWidth,meta.cellHeight,layout.transform):null;
  const alphaScale=[],pixels=[],inputContact=[],inspect=[],energy=[];
  for(let i=0;i<map.length;i++){
    const m=map[i],r=reports[i];
    const reviewed=audit?.get(m.source);
    if(reviewed)check(reviewed.after===m.nativeRGBA&&reviewed.restoredAlpha===(r.refine?.added??0)&&
      reviewed.restored===(r.refine?.pixels??0),'Matte preview differs from native '+i);
    check(m.file==='frames/'+frameName(name,i)&&m.native==='native/'+nativeName(m.source),'Unexpected filename '+i);
    check(m.source===r.index&&m.pts===r.pts,'Wrong cleanup record '+i);
    let cleanPost=r.post;
    if(r.refine){
      const {added,pixels,cleanPost:before}=r.refine;
      check(job.refine&&[added,pixels,before].every(n=>Number.isSafeInteger(n)&&n>=0)&&
        pixels<=source.width*source.height&&pixels<=added&&added<=pixels*255&&before+added===r.post,
        'Invalid protected alpha accounting '+i);
      cleanPost=before;
    }
    check(r.pre-cleanPost===sum(r.log.map(x=>x.removedAlpha)),'Removed alpha not accounted for '+i);
    check(!r.leak,'Visible green in native '+i);
    const img=cell(sheet,meta,i),raw=await read(f(m.file));
    check(raw.width===img.width&&raw.height===img.height&&sha(raw.rgba)===m.rgba&&sha(img.rgba)===m.rgba,'Cell differs from loose PNG '+i);
    const mask=alpha(img),box=bounds(mask,img.width,img.height);
    same(box,m.box,'Cell bbox mismatch '+i);
    check(box&&!Object.keys(edgeContact(mask,img.width,img.height,1)).length,'New boundary contact '+i);
    const native=await read(f(m.native));
    check(native.width===source.width&&native.height===source.height&&sha(native.rgba)===m.nativeRGBA,'Wrong native PNG '+i);
    const a=alpha(native);
    same(bounds(a,source.width,source.height),r.box,'Wrong native bounds '+i);
    same(edgeContact(a,source.width,source.height),r.edge,'Unreported source contact '+i);
    same(Object.keys(r.edge),m.inputContact,'Lost source warnings '+i);
    if(m.inputContact.length)inputContact.push(m.source);
    if(r.parts.review>0||r.log.some(x=>x.action==='review'))inspect.push(m.source);
    if(render){
      const replay=render(native),ringing=limitRinging(replay);
      same(ringing,m.ringing,'Chroma constraint mismatch '+i);
      check(sha(replay.rgba)===m.rgba,'Rerender failed '+i);
    }
    const report=checkPixels(img),metrics=alphaSummary(img,anchor.y);
    check(!report.green&&!report.hidden&&metrics.energy>0,'Unexpected colors or empty frame '+i);
    check(sum(a)===r.post,'Native alpha energy differs '+i);
    pixels.push(report);
    alphaScale.push(metrics.energy/(r.post*layout.transform.sx*layout.transform.sy));
    energy.push({index:i,native:r.post,cell:metrics.energy,belowFoot8:metrics.under8});
  }
  const result={pass:true,frames:map.length,cols:meta.cols,rows:meta.rows,size:[meta.cellWidth,meta.cellHeight],sheet:[sheet.width,sheet.height],
    anchor,frameRate:meta.frameRate,sourceStrictlyIncreasing:true,gridRGBA:map.length,clearBorder:map.length,
    inputContact,newContact:[],review:inspect,soft:stats(pixels.map(o=>o.soft)),green:sum(pixels.map(o=>o.green)),
    correctedRinging:sum(map.map(o=>o.ringing.pixels)),alphaConservation:stats(alphaScale),
    underFoot8:sum(energy.map(o=>o.belowFoot8)),energy,sha256:hashFile(f(stem+'.png')),pixelSHA256:sha(sheet.rgba),
    mapSHA256:hashFile(f('map.json')),metaSHA256:hashFile(f(stem+'.meta.json'))};
  if(sealed){
    const saved=get('verification.json'),summary=get('summary.json');
    same(result,saved,'Saved verification no longer matches');
    check(summary.status==='READY'&&summary.sha256===result.sha256&&summary.mapSHA256===result.mapSHA256&&summary.metaSHA256===result.metaSHA256,'Stale summary');
    return {...result,treeSHA256:manifest.treeSHA256,deep};
  }
  return result;
}
export function compareRuns(a,b){
  const res={};
  for(const k of ['sha256','pixelSHA256','metaSHA256','mapSHA256','treeSHA256'])res[k]=!!a[k]&&a[k]===b[k];
  return {...res,pass:res.sha256&&res.pixelSHA256&&res.metaSHA256&&res.mapSHA256};
}
