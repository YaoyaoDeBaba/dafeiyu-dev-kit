'use strict';
const fs=require('node:fs'),p=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const home=p.resolve(__dirname,'../..'),root=p.resolve(process.env.JYC_PROJECT||home);
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');
const json=f=>JSON.parse(read(f)),sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const slash=s=>s.replaceAll('\\','/'),rel=(base,f)=>slash(p.relative(base,f)),full=f=>p.resolve(root,f);
const mkdir=f=>fs.mkdirSync(f,{recursive:true});
function inside(base,file){
 const r=p.relative(base,file);
 return !!r&&!p.isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+p.sep)
}
function guard(base,f) {
 f=p.resolve(f); base=p.resolve(base);
 if(!inside(base,f))throw Error('outside '+base+' : '+f);
 for(let u=f;u!==base;u=p.dirname(u))if(fs.existsSync(u)&&fs.lstatSync(u).isSymbolicLink())throw Error('symlink/junction: '+u);
 return f;
}
function id(s){ if(!/^[A-Za-z0-9][A-Za-z0-9_-]{0,55}$/.test(s||'')||/^(?:con|aux|nul|prn|(?:com|lpt)\d)$/i.test(s))throw Error('invalid action or version id: '+s);return s}
function fresh(dir){guard(root,dir);if(fs.existsSync(dir))throw Error('refusing existing output: '+dir);mkdir(dir);return dir}
function write(f,data,replace=false){
 guard(root,f);mkdir(p.dirname(f));fs.writeFileSync(f,typeof data==='string'||Buffer.isBuffer(data)?data:JSON.stringify(data,null,2)+'\n',{flag:replace?'w':'wx'});
}
function copy(src,dst){guard(root,dst);mkdir(p.dirname(dst));fs.copyFileSync(src,dst,fs.constants.COPYFILE_EXCL)}
function files(dir,keep=()=>true){
 const out=[];const visit=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){
  const f=p.join(d,e.name);if(!keep(f,e))continue;
  if(e.isSymbolicLink())throw Error('unexpected symlink: '+f);
  if(e.isDirectory()) visit(f);else if(e.isFile())out.push(f);
 }};visit(dir);return out.sort();
}
function record(f,base=root){
 const h=sha(f);return {path:rel(base,f),absolute:p.resolve(f),bytes:fs.statSync(f).size,sha256:h,sha8:h.slice(0,8).toUpperCase()};
}
function verifyEntries(rows,base,strict=true){
 const errors=[];
 for(const row of rows){const f=guard(base,p.resolve(base,row.path));
 if(!fs.existsSync(f)||fs.statSync(f).size!==row.bytes||sha(f)!==row.sha256)errors.push(row.path)}
 if(errors.length&&strict)throw Error('missing or changed ('+errors.length+'): '+errors.slice(0,10).join(', '));
 return {checked:rows.length,errors}
}
function run(cmd,args,cwd=root,opts={}){
 return cp.execFileSync(cmd,args,{cwd,windowsHide:true,maxBuffer:64*1024*1024,encoding:'utf8',env:{...process.env,PYTHONDONTWRITEBYTECODE:'1',PYTHONUTF8:'1'},...opts});
}
function python(){
 for(const v of [process.env.JYC_PYTHON,'py','python','python3'].filter(Boolean))try{if(run(v,['-c','import PIL, numpy; print(1)']).trim()==='1')return v}catch{}
 throw Error('Need Python + Pillow + NumPy. Set JYC_PYTHON to a working interpreter.');
}
const modelFile=a=>'jyc-'+id(a)+'.json';
const actionDir=(a,b)=>guard(root,p.join(root,'work',id(b),id(a)));
const sampleNames={run:'T0137-D/Loop',attack:'T0137-E/attack'};
const sampleRoot='镜像/样板';
const legacy=(a,b)=>p.join(actionDir(a,b),'isolated',sampleRoot);
const product=(a,b)=>sampleNames[a]?p.join(legacy(a,b),sampleNames[a]):p.join(actionDir(a,b),'output');
const call=(file,...args)=>run(process.execPath,[p.join(__dirname,file),...args],root,{stdio:'inherit'});
function trace(work,cmd,args,cwd,label) {
 const log=p.join(work,'logs',id(label)+'.log');guard(root,log);mkdir(p.dirname(log));
 const started=Date.now(),fd=fs.openSync(log,'wx');
 try{run(cmd,args,cwd,{stdio:['ignore',fd,fd]})}catch(e){console.error('See',log,read(log).slice(-1450));throw e}finally{fs.closeSync(fd)}
 const ms=Date.now()-started;console.log(label,ms+' ms');return {label,ms,log:rel(work,log)};
}
module.exports={fs,p,cp,crypto,assert,root,home,read,json,sha,slash,rel,full,mkdir,inside,guard,id,fresh,write,copy,files,record,verifyEntries,run,python,modelFile,actionDir,sampleNames,sampleRoot,legacy,product,call,trace};
