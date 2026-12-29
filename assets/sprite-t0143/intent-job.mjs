import path from 'node:path';
import {readFileSync} from 'node:fs';
import {probe,decode,json,newDir,writeJson,write,hashFile,ensure,nameSafe} from './lib/base.mjs';
import {bitmap} from './lib/pixels.mjs';
import {schedule,sketch,measure} from './timeline.mjs';
import {reviewIntent} from './intent.mjs';

export async function runIntent(file,output){
  const job=json(file),base=path.dirname(path.resolve(file));
  const keys=['input','sourceSHA256','take','profile','expectedHits','count','minGap','tracking','originalByInput','label','scanEdges'];
  ensure(job&&typeof job==='object'&&Object.keys(job).every(k=>keys.includes(k))&&typeof job.input==='string','Unknown intent field or missing input','CONFIG');
  const load=v=>typeof v==='string'?json(path.resolve(base,v)):v;
  const input=path.resolve(base,job.input),source=probe(input);
  ensure(!job.sourceSHA256||job.sourceSHA256===source.sha256,'Pinned source changed','SOURCE_CHANGED');
  ensure(source.n>=6&&source.n<=1600&&source.width*source.height<=16777216,'Choose 6–1600 frames, at most 16 megapixels each','RESOURCE');
  const original=load(job.originalByInput)??null;
  if(original)ensure(Array.isArray(original)&&original.length===source.n&&original.every(x=>x===null||Number.isInteger(x)&&x>=0),'Bad originalByInput','CONFIG');
  ensure(job.scanEdges===undefined||typeof job.scanEdges==='boolean','scanEdges must be a boolean','CONFIG');
  const thumbnails=[],samples=[],edges=[];
  // Input paths can contain spaces and punctuation that the editor rejects
  // in an asset name. Preserve the path and give only such exports a safe id.
  let stem=path.parse(input).name;
  try{ensure(stem.length<=77,'Asset stem too long');nameSafe(stem)}
  catch{stem='attack_'+source.sha256.slice(0,12)}
  // Optional full-resolution pass, using the production matte and cleanup.
  // It never excludes an image, even where a blade visibly leaves the shot.
  let opened;
  if(job.scanEdges){
    const {normalize,openSource}=await import('./pipeline.mjs');
    opened=await openSource(normalize({input,name:stem,mode:'attack',sourceSHA256:source.sha256}));
  }
  for await(const f of opened?.part??decode(input,source)){
    samples.push(opened?.sketches[f.index]??sketch(f));
    if(opened){
      const edge=opened.pick(f.index).report.edge;
      if(Object.keys(edge).length)edges.push({i:f.index,edge});
    }
    const bytes=await bitmap(f).resize({width:480,height:360,fit:'inside',withoutEnlargement:true}).webp({quality:80}).toBuffer();
    thumbnails.push('data:image/webp;base64,'+bytes.toString('base64'));
  }
  ensure(hashFile(input)===source.sha256,'Source changed during decode','SOURCE_CHANGED');
  const plan=schedule(samples,source,{mode:'attack',count:job.count});
  const review=reviewIntent(plan,{duration:source.duration,expectedHits:job.expectedHits,minGap:job.minGap,visualDistance:measure(samples).d,
    take:load(job.take),profile:load(job.profile),tracking:load(job.tracking)});
  const recipe={input,...(stem===path.parse(input).name?{}:{name:stem}),mode:'attack',sourceSHA256:source.sha256,count:plan.selected.count};
  if(opened)review.edgeContacts=edges;
  const payload={source,recipe,original,review,thumbnails,motion:plan.motion,label:String(job.label??source.name)};
  const html=readFileSync(new URL('intent-view.html',import.meta.url),'utf8')
    .replace('__INTENT_DATA__',()=>JSON.stringify(payload).replaceAll('<','\\u003c'));
  const out=newDir(output);
  writeJson(path.join(out,'intent.json'),{source,review,recipe,original});
  if(opened)writeJson(path.join(out,'thumbs.json'),{sourceSHA256:source.sha256,thumbnails});
  writeJson(path.join(out,'plan.json'),plan);
  const page=write(path.join(out,'index.html'),html);
  return {out,page,status:review.status,mode:review.mode,expected:review.expectedHits,total:source.n,windowFrames:review.windowFrames,
    fullReview:review.fullReview,...(opened?{inputContact:edges.map(e=>e.i)}:{}),windows:review.windows.map(w=>[w.kind,w.from,w.to])};
}
