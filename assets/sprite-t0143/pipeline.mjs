import path from 'node:path';
import {hashFile,ensure,sha,round,sum,probe,allFrames,writeJson,write,newDir,getVersion,nameSafe,pad,json,home} from './lib/base.mjs';
import {read,save,sharp,grid} from './lib/pixels.mjs';
import {pins} from './lib/upstream.mjs';
import {sampleEven} from './lib/masks.mjs';
import {alignmentBoard,coordinateBoard} from './lib/boards.mjs';
import {prepareMatte,keyFrame} from './matte.mjs';
import {prepareCleanup,cleanFrame} from './cleanup.mjs';
import {calibrate,readReference} from './calibrate.mjs';
import {sketch,schedule,decisionTrace} from './timeline.mjs';
import {writeSheet,nativeName} from './export.mjs';
import {verifyRun,seal} from './verify.mjs';
import {validateRefine,checkWindow,recover} from './refine.mjs';
import {writeAudit} from './refine-audit.mjs';

const schema=['input','name','mode','count','start','end','fps','events','reference','landmarks','edge','watermark','ground','height',
  'heightFrom','padding','cellHeight','sourceSHA256','exclude','avoid','review','refine'];
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function keys(x,list,field){
  ensure(object(x),'Expected an object for '+field);
  for(const k of Object.keys(x))ensure(list.includes(k),'Unknown '+field+' field: '+k,'CONFIG');
}
function fileAt(base,p,field){
  ensure(typeof p==='string'&&p&&p.trim()===p,'Invalid path for '+field,'CONFIG');
  return path.resolve(base,p);
}
export function normalize(raw,base=process.cwd()){
  keys(raw,schema,'job');
  const input=fileAt(base,raw.input,'input');
  const v={name:nameSafe(raw.name??path.parse(input).name),input,mode:raw.mode??'attack',fps:raw.fps??24,start:raw.start??0,
    end:raw.end??null,count:raw.count??null,events:raw.events??[],edge:raw.edge??'natural',ground:raw.ground??'auto',watermark:raw.watermark??true,
    height:raw.height??null,heightFrom:raw.heightFrom??'auto',padding:raw.padding??5};
  ensure(v.name.length<=77,'Asset stem is too long');
  ensure(Array.isArray(v.events)&&v.events.every(Number.isInteger)&&new Set(v.events).size===v.events.length,'Use distinct integer source event indices');
  if(raw.exclude!==undefined){
    ensure(v.mode==='attack'&&raw.sourceSHA256&&Array.isArray(raw.exclude)&&raw.exclude.every(x=>Number.isInteger(x)&&x>=0&&!v.events.includes(x))
      &&new Set(raw.exclude).size===raw.exclude.length,'Exclusions require a pinned attack, distinct indices and no locked event conflicts','EXCLUDE');
    if(raw.exclude.length)v.exclude=[...raw.exclude].sort((a,b)=>a-b);
  }
  if(raw.avoid!==undefined){
    ensure(v.mode==='attack'&&raw.sourceSHA256&&Array.isArray(raw.avoid)&&new Set(raw.avoid).size===raw.avoid.length
      &&raw.avoid.every(x=>Number.isSafeInteger(x)&&x>=0&&!v.events.includes(x)&&!v.exclude?.includes(x)),
      'Avoid requires pinned attack frames distinct from excluded and locked inputs','AVOID');
    if(raw.avoid.length)v.avoid=[...raw.avoid].sort((a,b)=>a-b);
  }
  ensure(['attack','loop','once'].includes(v.mode)&&v.fps===24,'Use mode attack, once or loop and 24 fps');
  ensure(v.count==null||Number.isInteger(v.count)&&v.count>0&&v.count%6===0,'Frame count must be a positive multiple of six','COUNT');
  ensure(typeof v.watermark==='boolean'&&['natural','hard'].includes(v.edge),'Use boolean watermark and natural or hard edge');
  ensure(v.height==null||Number.isInteger(v.height)&&v.height>=24&&v.height<=2048,'Invalid height','HEIGHT');
  ensure(['auto','features'].includes(v.heightFrom),'Unknown heightFrom');
  ensure(Number.isFinite(v.start)&&v.start>=0&&(v.end==null||Number.isFinite(v.end)&&v.end>v.start),'Invalid trim');
  ensure(v.ground==='auto'||v.ground==='off'||Number.isFinite(v.ground)&&v.ground>=0,'Invalid ground');
  ensure(Number.isInteger(v.padding)&&v.padding>=4&&v.padding<=64,'Invalid padding');
  if(raw.cellHeight!=null){
    ensure(Number.isInteger(raw.cellHeight)&&raw.cellHeight>=24&&raw.cellHeight<=2048,'Bad fixed cell height','CELL_HEIGHT');
    v.cellHeight=raw.cellHeight;
  }
  if(raw.sourceSHA256!=null){
    ensure(/^[a-f\d]{64}$/i.test(raw.sourceSHA256),'Bad source SHA256','CONFIG');
    v.sourceSHA256=raw.sourceSHA256.toLowerCase();
  }
  if(raw.review!==undefined){
    keys(raw.review,['expectedHits','hits','originalByInput'],'review');
    const {expectedHits,hits,originalByInput}=raw.review;
    ensure(v.mode==='attack'&&v.sourceSHA256&&Number.isInteger(expectedHits)&&expectedHits>=1&&expectedHits<=64&&
      Array.isArray(hits)&&hits.every((h,i)=>v.events.includes(h)&&(!i||h>hits[i-1])),'Review requires a pinned attack and sorted marked hits within events','REVIEW');
    if(originalByInput!=null)ensure(Array.isArray(originalByInput)&&originalByInput.every(f=>f===null||Number.isSafeInteger(f)&&f>=0),
      'Invalid original frame table','REVIEW');
    v.review={expectedHits,hits,originalByInput:originalByInput??null};
  }
  if(raw.reference!=null){
    const r=typeof raw.reference==='string'?{meta:raw.reference}:raw.reference;
    keys(r,['meta','png','top','index'],'reference');
    v.reference={meta:fileAt(base,r.meta,'reference.meta'),index:r.index??0};
    if(r.png!=null)v.reference.png=fileAt(base,r.png,'reference.png');
    if(r.top!=null)v.reference.top=r.top;
  }
  if(raw.landmarks!=null){
    keys(raw.landmarks,['frame','x','top','sole','heightPx'],'landmarks');
    ensure(!v.reference&&v.heightFrom==='auto','Use either a reference or manual landmarks');
    v.landmarks={...raw.landmarks};
  }
  if(raw.refine!==undefined)v.refine=validateRefine(raw.refine);
  return v;
}

export function environment(){
  return {node:process.version,platform:process.platform,arch:process.arch,sharp:sharp.versions.sharp,vips:sharp.versions.vips,
    ffmpeg:getVersion('ffmpeg'),ffprobe:getVersion('ffprobe'),package:json(new URL('../../package.json',import.meta.url)).version,pins};
}
export function doctor(){
  const [major,minor]=process.versions.node.split('.').map(Number);
  ensure(major>22||major===22&&minor>=14,'Node 22.14 or newer is required');
  return {...environment(),outputRoot:home};
}

function signature(j){
  return JSON.stringify([j.input,j.start,j.end,j.edge,j.watermark,j.ground,j.refine]);
}
export async function openSource(job){
  const source=probe(job.input);
  if(job.sourceSHA256)ensure(source.sha256===job.sourceSHA256,'Source differs from the pinned SHA','SOURCE_CHANGED');
  ensure(source.n<=1600,'Select a shorter clip for the dynamic program','RESOURCE');
  ensure(source.width>=64&&source.height>=64,'The source is too small for semantic registration','RESOURCE');
  const raw=await allFrames(job.input,source),sketches=raw.map(sketch);
  const part=raw.filter(x=>x.pts>=job.start&&(job.end==null||x.pts<job.end));
  ensure(part.length>=6,'At least six frames required in the requested window','COUNT');
  if(job.refine)checkWindow(job.refine,part);
  const cache=new Map(),limit=Math.max(4,Math.floor(240*1024*1024/(source.width*source.height*4)));
  let matte,cleanup;
  function prepare(){
    matte??=prepareMatte(part,job);
    cleanup??=prepareCleanup(part,matte,job);
    return {matte,cleanup};
  }
  function baseline(i){
    prepare();
    const pos=i-part[0].index,f=part[pos];
    ensure(f&&f.index===i,'Source index outside the selected trim');
    const keyed=keyFrame(f,matte);
    const clean=cleanFrame(keyed,f,cleanup,matte,[part[pos-1],part[pos+1]].filter(Boolean));
    return {f,keyed,clean};
  }
  function pick(i){
    if(!cache.has(i)){
      const {f,keyed,clean:original}=baseline(i);
      const clean=job.refine?recover(f,keyed,original,matte,cleanup,job.refine):original;
      delete clean.kind;
      if(cache.size>=limit)cache.delete(cache.keys().next().value);
      cache.set(i,clean);
    }
    return cache.get(i);
  }
  return {source,sketches,part,prepare,pick,baseline,signature:signature(job)};
}

export const warningsText={
  MANUAL_AVOID:'部分画面禁止选取，原有时长保留。检查相邻姿势、关键时刻与跳步。',
  MANUAL_EXCLUSION:'已排除人工标记的输入帧，原 PTS 保留。请复查删段交界与速度。',
  HIT_COUNT_REVIEW:'人工标记的命中数量与预期不一致，请复查缺招、额外动作与保留标记。',
  SOURCE_EDGE:'原片帧边可见内容，核对刀光或刀尖是否已被原片截断。',
  REGION_REVIEW:'可见的低置信区域已保留，按 clean.json 的 review 框核对。',
  WATERMARK_REVIEW:'有未确认角标，已保留相应像素。',
  GROUND_UNCERTAIN:'地线不可靠，未按默认地线删除。检查脚底与反光。',
  SINGLE_CYCLE_ONLY:'只观测到一个完整周期，检查首尾拼接。',
  REFERENCE_AXIS_OFFSET:'参考锚轴与口部不一致，检查前倾和轴向。',
  VARIABLE_STANCE:'脚底高度变化较大，核对支撑相与腾空相。',
  FAST_PLAYBACK:'候选相对原片明显加速，复核动作可读性。',
  POSE_LOSS:'保留的运动量较少，建议同时比较更高帧数。',
  TIMING_DRIFT:'存在节奏偏移，检查 map.csv。',
  LITTLE_MOTION:'运动量过低，检查是否输入静止素材。',
  LOOP_SPEED:'输出周期与原速度有偏差。',LOOP_REVIEW_SEAM:'接缝速度异常，须复核。',
  LOOP_UNSAFE:'没有找到可信闭环，禁止按循环动作导出。',
  VFR_CHECK_PHASE:'帧间隔变化较大，检查循环步相。',
  MANUAL_REFERENCE:'使用任务提供的人工标定，位置正确性由该标定决定。',
  FACE_WITHOUT_LIP:'局部唇峰不可靠，X 使用已匹配的面部纹理。',
  POSE_SUPPORT_REVIEW:'可比站姿较少或模板跨度有限。',GROUND_UNCHECKED:'地线未参与交叉验证。',
  FEATURE_HEIGHT_REVIEW:'特征间距与头脚跨度存在分歧。'
};
async function previewSource(out,part,plan,job){
  const chosen=sampleEven(plan.selected.source,12);
  const items=chosen.map(i=>({image:part[i-part[0].index],label:(job.review?'I':'F')+pad(i,3)+'     '+plan.selected.pts[plan.selected.source.indexOf(i)].toFixed(3)+' s'}));
  await save(out+'/source-preview.png',await grid(items,{cols:Math.min(4,items.length),w:292,h:215,
    header:'原片取样    /    '+plan.selected.count+' 格   ·   '+plan.fps+' fps   ·   '+plan.mode,
    footer:'仅作索引。原片按显示时间解码，完整帧号与时间戳见 plan.json。'}));
}
async function previewOutput(out,product,cal,job,plan){
  const {map,layout}=product;
  const first=await read(out+'/'+map[0].file);
  await save(out+'/coordinates.png',await coordinateBoard(first,layout,cal));
  const contact=map.map(row=>({image:()=>read(out+'/'+row.file),label:pad(row.output,2)+(job.review?'   /   I':'   /   F')+pad(row.source,3)+(row.inputContact.length?'    ·  触边':''),
    color:row.inputContact.length?'#fac27d':null}));
  await save(out+'/preview.png',await grid(contact,{cols:6,w:238,h:181,label:28,gap:5,
    header:job.name+'    /    '+plan.selected.count+' 帧    ·    24 fps    ·    '+plan.selected.seconds+' s',
    footer:'每格为输出序号 / '+(job.review?'输入序号。原片映射见 trace.json。':'原片帧号。')+'橙色文字标记原片边缘可见内容，新增留白不会补画。'}));
}
function report(summary,plan,layout,cal,scene,reports){
  const q=plan.selected;
  return [
    '# '+summary.name+'　序列帧交付',
    '',
    '生成文件通过离线检验。'+(summary.warnings.length?'请先查看下方复核项。':'未触发自动警告。'),
    '',
    '## 导入',
    '',
    '在独立测试角色的动作槽内先附带 '+summary.meta+'，再选 '+summary.sheet+'。取消跳过空格后，点击网格切片。核对 '+layout.cols+' 列 × '+layout.rows+' 行、每格 '+layout.cellWidth+' × '+layout.cellHeight+'、24 fps、起止 0 至 '+(q.count-1)+'。'+
      (summary.mode==='loop'?'勾选循环。':'关闭循环。')+'锚点 X '+layout.anchorX+'，Y '+layout.anchorY+'。Y 从底边量起。请勿写入现役名片。',
    '',
    '## 数值',
    '',
    '|项目|结果|','|---|---|',
    '|时间|'+(plan.reviewed?'I':'F')+plan.range.first+' 至 '+(plan.reviewed?'I':'F')+plan.range.last+'，'+plan.range.frames+' → '+q.count+' 帧，目标 '+q.seconds+' s，倍率 '+q.speed+'× |',
    '|采样|最大间隔 '+q.maxGap+' 帧，运动量保留 '+round(q.motionRetained*100,2)+'%，近重复 '+q.nearDuplicates+' 对|',
    '|标定|'+cal.confidence+'，原片人中 '+cal.source.x+'，脚底 '+cal.source.y+'，标准身高 '+cal.source.heightPx+'，整段缩放 '+cal.target.percent+'%|',
    '|清理|地线 '+(scene.cleanup.ground??'未定')+'，删除分离区域 '+sum(reports.map(r=>r.parts.deleted??0))+'，实体回填 '+sum(reports.map(r=>r.counters.filled))+' 像素次|',
    '|边缘|原片触边 '+summary.inputContact.length+' 帧，格子新增触边 0 帧|',
    '|复量|'+summary.count+' 格逐像素等于散帧，PNG SHA8 '+summary.sha256.slice(0,8)+'，meta SHA8 '+summary.metaSHA256.slice(0,8)+'|',
    '',
    '## 复核项','',
    ...(summary.warnings.length?summary.warnings.map(w=>'- '+w+'　'+(warningsText[w]??'请复核测量记录。')):['无']),
    '',
    '原片触边帧　'+(summary.inputContact.join('、')||'无'),
    '',
    '## 证据','',
    'preview.png 查看选帧，alignment.png 查看语义定位，coordinates.png 查看坐标变换。map.csv 给出零起点行列和'+(plan.reviewed?'输入序号，trace.json 给出成品格、输入帧、已知原片帧和人工决定':'原帧号')+'，native 保留抠图后的原分辨率，frames 为成品格。clean.json 记录各区域依据和删除的 Alpha 总量。verification.json 给出像素复检。未使用训练标签，自动统计不代表真实精确率。'
  ].join('\n')+'\n';
}

export async function produce(raw,dest,{analysis=false,opened=null,log=()=>{}}={}){
  const cfg=normalize(raw);
  const out=newDir(dest);
  const dump=(name,obj,min=false)=>writeJson(out+'/'+name+'.json',obj,min);
  let stage='source';
  try{
    const shot=opened||await openSource(cfg);
    ensure(signature(cfg)===shot.signature,'Cannot reuse a different shot');
    const {source,part,sketches,prepare,pick}=shot;
    if(cfg.sourceSHA256)ensure(cfg.sourceSHA256===source.sha256,'Pinned source has changed','SOURCE_CHANGED');
    ensure(hashFile(cfg.input)===source.sha256,'Source changed during decode','SOURCE_CHANGED');
    // Persist the same key order as a replay, including when the caller did not pin the input.
    const job=normalize({...cfg,sourceSHA256:source.sha256});
    dump('job',job);dump('source',source);dump('environment',environment());
    stage='sampling';
    const plan=schedule(sketches,source,job);
    dump('plan',plan);
    if(job.review)dump('trace',decisionTrace(job,plan,source));
    await previewSource(out,part,plan,job);
    log({stage,input:source.n,choice:plan.selected.count,preferred:plan.preferred,warnings:plan.warnings});
    if(!analysis&&plan.loop&&!plan.loop.valid)ensure(false,warningsText.LOOP_UNSAFE,'LOOP_UNSAFE');
    stage='matte';
    const {matte,cleanup}=prepare();
    const scene={matte:matte.info,cleanup:cleanup.info};
    dump('scene',scene);
    const audit=job.refine?.diff?await writeAudit(out,job,shot,analysis):null;
    stage='calibration';
    const reference=cfg.reference?await readReference(cfg.reference):null;
    let cal=null;
    if(!analysis||reference||cfg.landmarks){
      try{
        cal=await calibrate(part,cleanup.info,pick,{...job,reference});
      }catch(e){
        if(!analysis||e.code!=='LANDMARKS_NEEDED')throw e;
        dump('calibration-issue',{message:e.message,code:e.code,evidence:e.evidence});
      }
    }
    if(cal){
      dump('calibration',cal);
      await save(out+'/alignment.png',await alignmentBoard(cal,pick,reference));
      if(cal.type==='manual'){
        // A confirmed pose can bootstrap a second video without copying
        // any project asset. The unscaled reference never enters the sheet.
        const frame=pick(cal.voted[0]);
        await save(out+'/profile/pose.png',frame);
        dump('profile/pose.meta',{cols:1,rows:1,cellWidth:frame.width,cellHeight:frame.height,frameCount:1,
          anchorX:cal.source.x/frame.width,anchorY:1-cal.source.y/frame.height,semanticTop:cal.source.top,
          sourceSHA256:source.sha256,sourceFrame:frame.index});
      }
      log({stage,anchors:[cal.source.x,cal.source.y],height:cal.source.heightPx,scale:cal.target.scale,confidence:cal.confidence});
    }
    const warnings=[...new Set([...plan.warnings,...cleanup.info.warnings,...(cal?.warnings??['LANDMARKS_NEEDED'])])];
    if(cleanup.info.marks.some(m=>!m.accepted))warnings.push('WATERMARK_REVIEW');
    if(analysis){
      const summary={status:'ANALYSIS',name:cfg.name,source:source.sha256,selection:plan.selected.source,
        recommended:plan.preferred,choice:plan.selected.count,loop:plan.loop?.valid??null,confidence:cal?.confidence??null,
        canRender:!!cal&&plan.loop?.valid!==false,warnings};
      dump('summary',summary);const sealed=seal(out,'analysis');return {out,...summary,treeSHA256:sealed.treeSHA256,...(audit?{audit}:{})};
    }
    stage='cleanup';
    const rows=[];
    for(const index of plan.selected.source){
      const im=pick(index);
      ensure(im.report.box,'No subject at frame '+index,'EMPTY');
      const file='native/'+nativeName(index);
      await save(out+'/'+file,im);
      rows.push({file,report:im.report,hash:sha(im.rgba)});
    }
    const reports=rows.map(r=>r.report);
    dump('clean',reports,true);
    log({stage,frames:rows.length,green:sum(reports.map(r=>r.leak))});
    stage='export';
    const product=await writeSheet({out,job,plan,cal,rows,source});
    await previewOutput(out,product,cal,job,plan);
    stage='verification';
    const v=await verifyRun(out,{sealed:false,deep:true});
    ensure(v.sha256===product.sha256&&v.pixelSHA256===product.rgba,'Sheet was modified before verification','VERIFY');
    dump('verification',v);
    if(v.inputContact.length)warnings.push('SOURCE_EDGE');
    if(v.review.length)warnings.push('REGION_REVIEW');
    const summary={status:'READY',name:job.name,mode:job.mode,sheet:product.sheetPNG,meta:product.sheetJSON,
      sourceSHA256:source.sha256,count:v.frames,cell:v.size,seconds:plan.selected.seconds,anchor:[product.meta.anchorX,product.meta.anchorY],
      confidence:cal.confidence,inputContact:v.inputContact,review:v.review,warnings,
      sha256:v.sha256,mapSHA256:v.mapSHA256,metaSHA256:v.metaSHA256,pixelSHA256:v.pixelSHA256};
    dump('summary',summary);
    write(out+'/README.md',report(summary,plan,product.layout,cal,scene,reports));
    const manifest=seal(out);
    return {out,...summary,treeSHA256:manifest.treeSHA256,...(audit?{audit}:{})};
  }catch(e){
    const error={status:'BLOCKED',stage,code:e.code??'ERROR',message:e.message,evidence:e.evidence};
    dump('failure',error);
    throw Object.assign(e,{out,stage});
  }
}
// Consecutive jobs with an identical source/window and keyer share a decode,
// plate, ground scan and bounded cache. No shared mutable output directories.
export async function batch(spec,dest,{base=process.cwd(),analysis=false,log=()=>{}}={}){
  keys(spec,['defaults','jobs'],'batch');
  ensure(Array.isArray(spec.jobs)&&spec.jobs.length>0,'No batch jobs');
  keys(spec.defaults??{},schema,'defaults');
  const jobs=spec.jobs.map(entry=>{keys(entry,schema,'batch job');return normalize({...spec.defaults,...entry},base);});
  ensure(new Set(jobs.map(job=>job.name.normalize('NFC').toLowerCase())).size===jobs.length,'Duplicate batch outputs','COLLISION');
  const out=newDir(dest),results=[];
  let opened=null;
  for(const job of jobs){
    try{
      if(signature(job)!==opened?.signature){
        opened=null;
        opened=await openSource(job);
      }
      const result=await produce(job,path.join(out,job.name),{analysis,opened,log});
      results.push(result);
    }catch(e){
      results.push({name:job.name,status:'BLOCKED',code:e.code??'ERROR',message:e.message,stage:e.stage??'source',out:e.out});
    }
  }
  const summary={out,total:jobs.length,passed:results.filter(x=>x.status!=='BLOCKED').length,results};
  writeJson(out+'/batch.json',summary);
  return summary;
}
