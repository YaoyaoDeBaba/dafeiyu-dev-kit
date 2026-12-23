import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import os from 'node:os';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';

const dshHome=path.resolve(process.env.DSH_HOME?.trim()||path.join(os.homedir(),'.dsh'));
export const home=path.join(dshHome,'storages','dsh-dev-kit-dafeiyu','sprite-t0143');
export const rel = p => path.relative(home,p).replaceAll('\\','/');
export const abs = (...args) => path.resolve(home, ...args);
export const sha = b => createHash('sha256').update(b).digest('hex');
export const hashFile = p => sha(fs.readFileSync(p));
export const json = p => JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
export const pad = (n, len=2) => String(n).padStart(len,'0');
export const clamp = (x, a=0, b=1) => Math.max(a,Math.min(b,x));
export const byte = v => clamp(Math.round(v),0,255);
export const round = (x,d=4) => +x.toFixed(d);
export const sum = v => v.reduce((a,b)=>a+b,0);
export const mean = v => v.length ? sum(v)/v.length : 0;
export function quantile(v,p=.5){
  if (!v.length) return 0;
  const a = [...v].sort((a,b)=>a-b), j=(a.length-1)*clamp(p), i=Math.floor(j);
  return a[i]+(a[Math.min(i+1,a.length-1)]-a[i])*(j-i);
}
export const median = v => quantile(v);
export function stats(v) {
  if (!v.length) return {n:0};
  const m=mean(v);
  return {n:v.length, min:round(Math.min(...v)), p05:round(quantile(v,.05)), median:round(median(v)),
    mean:round(m), p95:round(quantile(v,.95)), max:round(Math.max(...v)), sd:round(Math.sqrt(mean(v.map(x=>(x-m)**2))))};
}
export function ensure(cond,msg,code='INPUT') {
  if(!cond) throw Object.assign(new Error(msg), {code});
}
export function nameSafe(s){
  ensure(typeof s==='string' && /^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,95}$/u.test(s)
    && !s.endsWith('.') && !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(s), 'Invalid asset name: '+s);
  return s;
}
// Keep outputs in the active profile's data directory, outside the plugin.
// Trust the host's DSH_HOME, never a link below it or a caller-supplied root.
export function local(p) {
  const v=abs(p), r=path.relative(home,v);
  ensure(r && !r.startsWith('..') && !path.isAbsolute(r) && !r.includes(':'), 'Output must stay inside '+home+' (got '+v+')','PATH');
  const parts=path.relative(dshHome,v).split(path.sep);
  ensure(parts.every(s=>!/[. ]$/.test(s)&&!/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(s)), 'Invalid output name','PATH');
  let x=dshHome;
  for(const part of parts){
    x=path.join(x,part);
    const st=fs.lstatSync(x,{throwIfNoEntry:false});
    if(!st)break;
    ensure(!st.isSymbolicLink(),'Refusing symlink/junction in output: '+x,'PATH');
  }
  return v;
}
export function mkdir(d) { const x=local(d); fs.mkdirSync(x,{recursive:true}); return x; }
export function newDir(p) {
  const v=local(p);
  fs.mkdirSync(path.dirname(v),{recursive:true});
  local(v);
  ensure(!fs.existsSync(v),'Output exists. Pick a fresh run directory: '+v,'EXISTS');
  fs.mkdirSync(v);return v;
}
export function write(p,data) {
  const v=local(p);if(path.dirname(v)!==home)mkdir(path.dirname(v));
  fs.writeFileSync(v,data,{flag:'wx'}); return v;
}
export function writeJson(p,obj,compact=false) {
  return write(p,JSON.stringify(obj,(k,v)=>{
    if(typeof v==='number' && !Number.isFinite(v)) throw new Error('Not finite: '+k);
    return v;
  },compact?0:2)+'\n');
}
export const exe= (cmd,args,opts={})=>execFileSync(cmd,args,{windowsHide:true,maxBuffer:64*1024*1024, ...opts});
export function getVersion(cmd){
  return exe(cmd,['-version'],{encoding:'utf8'}).split(/\r?\n/)[0];
}
export function probe(src) {
  const input=path.resolve(src);
  ensure(fs.statSync(input).isFile(),'File expected');
  const res=JSON.parse(exe('ffprobe',['-v','error','-protocol_whitelist','file,pipe','-select_streams','v:0','-show_entries',
    'stream=width,height,pix_fmt,r_frame_rate,avg_frame_rate,nb_frames,duration,codec_name,color_space,color_range:stream_side_data=rotation:frame=best_effort_timestamp_time,duration_time','-of','json',input]));
  const s=res.streams?.[0], {width,height}=s||{};
  ensure(width>0&&height>0&&res.frames?.length,'No video frames: '+src);
  ensure(!s.side_data_list?.some(x=>x.rotation),'Rotate the source upright first. Implicit autorotation would invalidate landmark coordinates.','ROTATION');
  const pts=res.frames.map(x=>+x.best_effort_timestamp_time);
  ensure(pts.every((x,i)=>Number.isFinite(x)&&(!i||pts[i-1]<x)),'Missing or non-monotonic video timestamps','PTS');
  const delta=pts.slice(1).map((x,i)=>x-pts[i]);
  const dt=median(delta)||+res.frames.at(-1).duration_time||1/24;
  const n=pts.length, start=pts[0];
  return {name:path.basename(input),sha256:hashFile(input),width,height,n,codec:s.codec_name,pixFmt:s.pix_fmt,
    colorSpace:s.color_space,colorRange:s.color_range,rate:s.avg_frame_rate,nominalFps:round(1/dt,5),
    duration:round(pts.at(-1)-start+(+res.frames.at(-1).duration_time||dt),6),
    start,pts:pts.map(t=>round(t-start,6)),delta:stats(delta)};
}
// Read presentation-order RGBA without fps resampling, without creating source-side files.
export async function* decode(src,meta) {
  const {width,height,n}=meta, bytes=width*height*4;
  const proc=spawn('ffmpeg',['-nostdin','-hide_banner','-v','error','-protocol_whitelist','file,pipe','-threads','3','-i',path.resolve(src),
    '-map','0:v:0','-fps_mode','passthrough','-filter_threads','2','-pix_fmt','rgba','-f','rawvideo','pipe:1'],
    {stdio:['ignore','pipe','pipe'],windowsHide:true});
  let msg='',k=0,filled=0,buf;
  proc.stderr.on('data',data=>{msg=(msg+data).slice(-4000)});
  const close=once(proc,'close').catch(e=>[1,e.message]);
  try{
    for await (const chunk of proc.stdout) {
      let at=0;
      while(at<chunk.length){
        if(!filled)buf=Buffer.allocUnsafe(bytes);
        const len=Math.min(bytes-filled,chunk.length-at);
        chunk.copy(buf,filled,at,at+len);
        filled+=len;at+=len;
        if(filled===bytes){
          yield {index:k,pts:meta.pts[k],width,height,rgba:buf};
          filled=0;k++;
        }
      }
    }
    const [exit,signal]=await close;
    ensure(exit===0&&!filled&&k===n,'Decode failed '+k+'/'+n+' '+(signal||'')+' '+msg,'DECODE');
  }finally{
    if(proc.exitCode===null && proc.signalCode===null)proc.kill();
    await close;
  }
}
export async function allFrames(src,meta=probe(src)){
  ensure(meta.width*meta.height*meta.n*4<=1500*1024*1024,'Over 1500 MiB. Use a shorter lossless segment.','RESOURCE');
  const frames=[];for await (const frame of decode(src,meta))frames.push(frame);
  return frames;
}
export function inventory(root) {
  const list=[];
  function walk(d){
    for(const f of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
      if(f.isSymbolicLink())continue;
      const file=path.join(d,f.name);
      if(f.isDirectory())walk(file);
      else if(f.isFile())list.push({file:path.relative(root,file).replaceAll('\\','/'),bytes:fs.statSync(file).size,sha256:hashFile(file)});
    }
  }
  walk(root);return list;
}
