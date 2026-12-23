// T0153 Film R3b — adapter only. Pinned T0143 implementation is byte-identical to T0150.
import { readFileSync,writeFileSync,openSync,readSync,closeSync,statSync } from 'node:fs'
import { resolve,join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const base=new URL('../vendor/dsh-dev-kit-dafeiyu/',import.meta.url)
const sha=x=>createHash('sha256').update(x).digest('hex')
const bytes=readFileSync(new URL('sha256.json',base))
assert.equal(sha(bytes),'786975188e244d46710ea5e095b7d4ec211aa7bb587c36b75e58b00be2fffd4b','Unknown sprite snapshot')
const pins=JSON.parse(bytes)
for(const [f,digest] of Object.entries(pins))assert.equal(sha(readFileSync(new URL(f,base))),digest,f)
const {prepareMatte,keyFrame}=await import(new URL('assets/sprite-t0143/matte.mjs',base))
const {prepareCleanup,cleanFrame}=await import(new URL('assets/sprite-t0143/cleanup.mjs',base))
const [source,work]=process.argv.slice(2).map(x=>resolve(x))
const width=1112,height=834,n=width*height*4
assert.equal(statSync(source).size,97*n)
const fd=openSync(source,'r')
function raw(index) {
  const rgba=Buffer.allocUnsafe(n)
  assert.equal(readSync(fd,rgba,0,n,index*n),n)
  return {index,pts:index/24,width,height,rgba}
}
function input(i) {
  const rgba=readFileSync(join(work,'P'+i+'.rgba'))
  assert.equal(rgba.length,n)
  return {index:i,pts:i/24,width,height,rgba}
}
// Estimate background on untouched exposures. Use native 1:1 resolution, including heel contacts.
const refs=Array.from({length:96},(_,i)=>raw(i))
closeSync(fd)
const matte=prepareMatte(refs,{edge:'natural'})
writeFileSync(join(work,'plate.rgba'),matte.plate,{flag:'wx'})
const state=prepareCleanup(refs,matte,{ground:'auto',watermark:false})
const report={tool:'sprite-t0143',line:'T0150',pins,plate:matte.info,cleanup:state.info,frames:[]}
console.log('T0143 plate',matte.info,'ground',state.line)
refs.length=0
const ring=new Map()
function get(i){
  if(!ring.has(i)){
    const f=input(i)
    ring.set(i,{f,k:keyFrame(f,matte)})
  }
  return ring.get(i)
}
for(let i=0;i<96;i++){
  const {f,k}=get(i)
  const near=[i-1,i+1].filter(x=>x>=0&&x<96).map(x=>get(x).k)
  const result=cleanFrame(k,f,state,matte,near)
  const info=result.report
  assert.equal(info.leak,0,'T0143 spill at frame '+i)
  writeFileSync(join(work,'M'+i+'.rgba'),result.rgba,{flag:'wx'})
  writeFileSync(join(work,'K'+i+'.bin'),result.kind,{flag:'wx'})
  report.frames.push({...info,rgba:sha(result.rgba)})
  ring.delete(i-1)
  if((i+1)%24===0)console.log('T0143',i+1,'/ 96',info.box,info.counters)
}
writeFileSync(join(work,'sprite.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
