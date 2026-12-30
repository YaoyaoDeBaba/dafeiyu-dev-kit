import path from 'node:path';
import {readFileSync} from 'node:fs';
import {ensure,local,json,sha,write,writeJson} from './lib/base.mjs';
import {save,read,raster,bitmap} from './lib/pixels.mjs';
import {checkSeal} from './verify.mjs';
import {recover} from './refine.mjs';

// One byte per magnitude, with no display gamma or threshold in the PNG itself.
export function delta(key,clean,after){
  const {width,height}=key,img=raster(width,height);
  const stats={lost:0,lostAlpha:0,raised:0,raisedAlpha:0,restored:0,restoredAlpha:0,lowAfterCleanup:0,lowAfterRecovery:0};
  for(let j=0;j<img.rgba.length;j+=4){
    const a=key.rgba[j+3],b=clean.rgba[j+3],c=after.rgba[j+3];
    const loss=Math.max(0,a-b),gain=Math.max(0,b-a),fix=c-b;
    ensure(fix>=0,'Unexpected refinement loss','ACCOUNTING');
    img.rgba[j]=loss;img.rgba[j+1]=gain;img.rgba[j+2]=fix;img.rgba[j+3]=255;
    stats.lost+=+(loss>0);stats.lostAlpha+=loss;stats.raised+=+(gain>0);stats.raisedAlpha+=gain;
    stats.restored+=+(fix>0);stats.restoredAlpha+=fix;
    stats.lowAfterCleanup+=+(a>=50&&b<50);stats.lowAfterRecovery+=+(a>=50&&c<50);
  }
  return {img,stats};
}

export async function writeAudit(out,job,shot,analysis){
  const cfg=job.refine,{matte,cleanup}=shot.prepare(),source=shot.source;
  const key=sha(JSON.stringify(['refine-v1',json(new URL('../../package.json',import.meta.url)).version,
    source.sha256,matte.info.plateSHA,job.start,job.end,job.edge,job.ground,job.watermark,
    shot.part[0].index,shot.part.at(-1).index,process.versions.node]));
  const dir=path.join(out,'matte'),frames=[],previews=[];
  let prev,cache;
  if(cfg.reuse){
    ensure(analysis,'reuse is for analysis only. Remove it for final production.','REFINE');
    prev=local(cfg.reuse);
    ensure(checkSeal(prev).kind==='analysis','Expected a sealed analysis','REFINE');
    cache=json(local(path.join(prev,'matte','audit.json')));
    ensure(cache.key===key,'Source, window or base key settings changed','REFINE');
  }
  for(const i of cfg.diff){
    const f=shot.part[i-shot.part[0].index],prefix='I'+i;
    let keyed,clean;
    const rec=cache?.frames.find(v=>v.i===i);
    if(rec){
      const load=async name=>{
        const img=await read(local(path.join(prev,'matte',prefix+'-'+name+'.png')));
        ensure(img.width===f.width&&img.height===f.height&&sha(img.rgba)===rec[name],'Damaged base cache','REFINE');
        return img;
      };
      keyed=await load('key');clean=await load('clean');
    }else ({keyed,clean}=shot.baseline(i));
    const result=recover(f,keyed,{...clean,report:clean.report??{post:rec.post}},matte,cleanup,cfg);
    const {img,stats}=delta(keyed,clean,result);
    const record={i,pts:f.pts,cached:!!rec,post:clean.report?.post??rec.post,...stats};
    for(const [name,data] of Object.entries({key:keyed,clean,after:result,delta:img})){
      record[name]=sha(data.rgba);
      await save(path.join(dir,prefix+'-'+name+'.png'),data);
    }
    // A file:// image can taint a canvas. Embed only the three small masks.
    const uri=async pipeline=>'data:image/png;base64,'+(await pipeline.png().toBuffer()).toString('base64');
    previews.push({before:await uri(bitmap(keyed).extractChannel(3)),after:await uri(bitmap(result).extractChannel(3)),
      delta:await uri(bitmap(img))});
    frames.push(record);
  }
  const audit={schema:'sprite-matte-1',key,sourceSHA256:source.sha256,width:source.width,height:source.height,frames};
  writeJson(path.join(dir,'audit.json'),audit);
  const page=readFileSync(new URL('refine-view.html',import.meta.url),'utf8').replace('__AUDIT__',()=>JSON.stringify({...audit,previews}).replaceAll('<','\\u003c'));
  write(path.join(dir,'index.html'),page);
  return {page:path.join(dir,'index.html'),frames:frames.length,cached:frames.filter(r=>r.cached).length};
}
