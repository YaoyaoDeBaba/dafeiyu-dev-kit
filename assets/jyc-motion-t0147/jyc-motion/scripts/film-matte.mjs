// T0153 S1. Remove the old weapon before keying, never before measuring the background.
import { readFileSync,writeFileSync,openSync,readSync,closeSync,statSync } from 'node:fs'
import { resolve,join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import sprite from './sprite-source.cjs'
const sha=x=>createHash('sha256').update(x).digest('hex')
const provider=sprite.choose(),pins=provider.hashes
const [source,work]=process.argv.slice(2).map(x=>resolve(x))
const stamp=JSON.parse(readFileSync(join(source,'../sprite-source.json'),'utf8'))
assert.deepEqual(stamp.provider,provider,'sprite provider changed after sampling')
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
const {matte,state,clean}=sprite.prepare(provider,refs,input)
writeFileSync(join(work,'plate.rgba'),matte.plate,{flag:'wx'})
const report={tool:'sprite-t0143',line:'T0153.R3c.S1',provider,pins,plate:matte.info,cleanup:state.info,frames:[]}
console.log('T0143 plate',matte.info,'ground',state.line)
refs.length=0
for(let i=0;i<96;i++){
  const result=clean(i)
  const info=result.report
  writeFileSync(join(work,'M'+i+'.rgba'),result.rgba,{flag:'wx'})
  writeFileSync(join(work,'K'+i+'.bin'),result.kind,{flag:'wx'})
  report.frames.push({...info,rgba:sha(result.rgba)})
  if((i+1)%24===0)console.log('T0143',i+1,'/ 96',info.box,info.counters)
}
writeFileSync(join(work,'sprite.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
