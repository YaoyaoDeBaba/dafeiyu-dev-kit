import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync, execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mkdtempSync, readFileSync, readdirSync, existsSync, writeFileSync, rmSync, mkdirSync, symlinkSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startT0143 } from '../src/sprite-t0143/start.js'
import { buildT0143Tools } from '../src/sprite-t0143/tools.js'
import { createRunner, command } from '../src/sprite-t0143/service.js'
import { installBundledSkills } from '../src/sprite/skill.js'

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
// The suite imports the published JS/CJS assets directly, not TS stubs.
await import(new URL('../../tests/take-intent.test.mjs', import.meta.url).href)
await import(new URL('../../tests/refine.test.mjs', import.meta.url).href)
const assets = path.join(project, 'assets', 'sprite-t0143')
const fake = () => mkdtempSync(path.join(os.tmpdir(), 'sprite-t0143-test-'))
function cleanup(dir: string) {
  assert.equal(path.dirname(dir), path.resolve(os.tmpdir()))
  assert.match(path.basename(dir), /^sprite-t0143-test-[a-zA-Z0-9]+$/)
  rmSync(dir, { recursive: true, force: true })
}
const log = () => {}

test('T0143 独立软挂载，4 个定义仅含轻量参数，无提示词，幂等注销', async () => {
  const calls: string[] = [], defs: Record<string, unknown>[] = []
  let disposed = 0
  const handle = startT0143({ get(n, optional) {
    calls.push(n); assert.equal(optional, true)
    return { register(d: Record<string, unknown>) { defs.push(d); return () => { disposed++ } } }
  } }, { dshHome: project, log })
  assert.deepEqual(calls, ['tools'])
  assert.deepEqual(defs.map(d => d.name), ['guide', 'doctor', 'run', 'verify'].map(x => 'sprite_t0143_' + x))
  assert.equal(handle.probe.tools, 'registered(4)')
  assert.ok(Buffer.byteLength(JSON.stringify(defs)) < 3200)
  for (const d of defs) {
    assert.equal(typeof d.execute, 'function')
    assert.equal((d.parameters as {type: string}).type, 'object')
    assert.ok(Number(d.timeoutMs) >= 15_000)
    const o = d.output as { schema: {type:string}; render: (a: unknown, v: string) => unknown }
    assert.deepEqual(o.schema, { type: 'string' })
    assert.deepEqual(o.render({}, 'result'), [{ type: 'text', text: 'result' }])
  }
  const guide = defs[0]!.execute as () => Promise<string>
  assert.equal(await guide(), readFileSync(path.join(assets, 'SKILL.md'), 'utf8'))
  handle.stop(); handle.stop(); assert.equal(disposed, 4)
  await assert.rejects(guide(), /停止/)
})

test('T0143 无内核、注册冲突、注销抛错均隔离', () => {
  const deps = { dshHome: project, log }
  assert.equal(startT0143({}, deps).probe.tools, 'no-tools')
  assert.match(startT0143({ get() { throw Error('offline') } }, deps).probe.tools!, /offline/)
  let called = 0
  const h = startT0143({ get() { return { register() {
    if (++called === 2) throw new Error('conflict')
    return () => { throw Error('gone') }
  } } } }, deps)
  assert.equal(called, 4)
  assert.match(h.probe.tools!, /doctor.*conflict/)
  h.stop(); h.stop()
})

test('T0143 指南按需读，原安装器只铺原技能', async () => {
  const home = fake()
  try {
    const staging = path.join(home, 'empty')
    mkdirSync(staging)
    const r = createRunner(staging, home)
    const defs = buildT0143Tools(r)
    assert.equal(defs.length, 4)
    assert.deepEqual(readdirSync(staging), [])
    await assert.rejects(r.execute('guide', {}), /ENOENT/)
    writeFileSync(path.join(staging, 'SKILL.md'), 'A')
    writeFileSync(path.join(staging, 'README.md'), 'B')
    assert.equal(await r.execute('guide', {}), 'A')
    assert.equal(await r.execute('guide', {topic:'params'}), 'B')
    await assert.rejects(r.execute('guide', {topic:'../outside'}))
    await assert.rejects(r.execute('doctor', {shell:true}), /未知参数/)
    const installed = installBundledSkills({dshHome:home,assetsRoot:path.join(project,'assets','skills'),version:'test',log})
    assert.deepEqual(installed.installed, ['dafeiyu-sprite'])
    assert.deepEqual(readdirSync(path.join(home, 'skills')), ['dafeiyu-sprite'])
    const body = readFileSync(path.join(home, 'skills', 'dafeiyu-sprite','SKILL.md'),'utf8')
    assert.doesNotMatch(body,/sprite_t0143/)
    r.stop()
  } finally { cleanup(home) }
})

test('T0143 参数白名单，路径只作 argv，任务及输出隔离', () => {
  const source = path.join(project, 'a & b 视频.mp4'), job = path.join(project, 'x.json')
  assert.equal(command('run',{source})[0],'run')
  assert.equal(command('run',{source:job})[0],'run')
  const a = command('run', {source,reference:job,mode:'once',height:322,count:24,end:4,cellHeight:385})
  assert.deepEqual(a.slice(3),['--reference='+job,'--mode=once','--end=4','--height=322','--count=24','--cell-height=385'])
  assert.equal(a[1], '--input=' + source)
  assert.notEqual(a[2], command('run', {source})[2])
  assert.equal(command('run', {source:job, task:'batchAnalyze'}).at(-1),'--analysis')
  assert.equal(command('run', {source:job, task:'intent'})[0],'intent')
  assert.throws(()=>command('run',{source,task:'intent'}))
  assert.throws(()=>command('run',{source:job,task:'intent',count:6}))
  assert.equal(command('verify', {run:project,mode:'repeat'})[0], 'repeat')
  for (const invalid of [{source,task:'exec'},{source,count:7},{source,mode:'loopx'},{source:'relative.mp4'},
    {source:job,task:'batch',mode:'attack'},{source,task:'batch'},{source,height:0},{source:job,reference:job}]) {
    assert.throws(() => command('run',invalid))
  }
})

test('T0143 子进程可中止，互斥，停止后不接单', async () => {
  const home = fake()
  try {
    writeFileSync(path.join(home,'cli.mjs'),'setInterval(()=>{},5000)')
    const runner = createRunner(home,home), ctl = new AbortController()
    const job = runner.execute('doctor',{}, {signal:ctl.signal})
    await assert.rejects(runner.execute('doctor', {}), /已有/)
    ctl.abort()
    await assert.rejects(job, /取消/)
    const second = runner.execute('doctor',{})
    runner.stop();runner.stop()
    await assert.rejects(second, /停止/)
    await assert.rejects(runner.execute('guide',{}),/停止/)
  } finally {cleanup(home)}
})

// The base plugin supports Node 20 and does not require optional tools on CI.
// Where the production runtime is present, exercise it with a deterministic short clip.
const [major=0,minor=0] = process.versions.node.split('.').map(Number)
const supported = (major>22 || major===22 && minor>=14) &&
  ['ffmpeg','ffprobe'].every(cmd => spawnSync(cmd,['-version'],{windowsHide:true}).status===0)
test('T0143 实际制作、批量分析、复跑、验证和越界拒绝', {skip: !supported,timeout:120_000}, async () => {
  const home = fake(), runner = createRunner(assets, home)
  const run = async (p:Record<string,unknown>) => JSON.parse(await runner.execute('run',p))
  try {
    const env=JSON.parse(await runner.execute('doctor',{}))
    assert.equal(env.sharp,'0.34.5')
    assert.equal(env.outputRoot,path.join(home,'storages','dsh-dev-kit-dafeiyu','sprite-t0143'))
    const source=path.join(home,'试验 & 动作.mkv'), spec=path.join(home,'job.json')
    const w=320,h=320,n=12,buf=Buffer.alloc(w*h*3*n)
    for (let t=0,p=0;t<n;t++) for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const u=x-157-20*Math.sin(t*.5)
      const figure=(u*u+(y-80)**2<32*32 || (Math.abs(u)<32 && y>96 && y<210) ||
        (Math.abs(Math.abs(u)-19)<10 && y>=208 && y<274))
      buf[p++]=figure?120:32;buf[p++]=figure?57:150;buf[p++]=figure?31:33
    }
    execFileSync('ffmpeg',['-v','error','-nostdin','-n','-f','rawvideo','-pix_fmt','rgb24','-s',w+'x'+h,'-r','24',
      '-i','pipe:0','-c:v','ffv1','-pix_fmt','bgra','-threads','2',source],{input:buf,windowsHide:true})
    const job={input:path.basename(source),name:'Demo',mode:'once',height:128,landmarks:{frame:0,x:157,top:49,sole:274}}
    writeFileSync(spec,JSON.stringify({input:job.input,expectedHits:1,scanEdges:true}))
    const review=await run({source:spec,task:'intent'})
    assert.equal(review.status,'REVIEW_REQUIRED')
    assert.equal(review.total,n)
    assert.ok(existsSync(review.page))
    const table=JSON.parse(readFileSync(path.join(path.dirname(review.page),'thumbs.json'),'utf8'))
    assert.equal(table.thumbnails.length,n)
    assert.match(table.thumbnails[0],/^data:image\/webp;base64,/)
    const intent=JSON.parse(readFileSync(path.join(path.dirname(review.page),'intent.json'),'utf8'))
    assert.deepEqual(intent.review.edgeContacts,[])
    assert.equal(intent.recipe.input,source)
    assert.equal(intent.recipe.name,'attack_'+table.sourceSHA256.slice(0,12))
    assert.doesNotMatch(readFileSync(review.page,'utf8'),/fetch\(|<script src=/)
    writeFileSync(spec,JSON.stringify(job))
    const prod=await run({source:spec})
    const analyze = async (refine:unknown) => {
      writeFileSync(spec,JSON.stringify({...job,refine}))
      return run({source:spec,task:'analyze'})
    }
    await assert.rejects(run({source:spec,task:'analyze',refine:{diff:[0]}}),/未知参数/)
    await assert.rejects(analyze({diff:[n]}), /REFINE|outside trim/)
    const diag=await analyze({diff:[1]})
    assert.equal(diag.audit.cached,0)
    assert.doesNotMatch(readFileSync(diag.audit.page,'utf8'),/fetch\(|<script src=|__AUDIT__/)
    const again=await analyze({diff:[1,4],reuse:diag.out,sole:[{box:[110,225,90,60]}]})
    assert.equal(again.audit.cached,1)
    await assert.rejects(analyze({diff:[1],reuse:home}),/PATH|outside/)
    writeFileSync(spec,JSON.stringify({...job,refine:{diff:[2,3]}}))
    const diagnosticOnly=await run({source:spec})
    assert.equal(diagnosticOnly.pixelSHA256,prod.pixelSHA256)
    writeFileSync(spec,JSON.stringify(job))
    assert.equal(prod.status,'READY')
    assert.equal(prod.count,12)
    assert.ok(existsSync(prod.sheet)&&existsSync(prod.meta))
    assert.equal(JSON.parse(await runner.execute('verify',{run:prod.out,mode:'deep'})).gridRGBA,12)
    const repeat=JSON.parse(await runner.execute('verify',{run:prod.out,mode:'repeat'}))
    assert.ok(repeat.comparison.treeSHA256 && repeat.comparison.pass)
    const batch=path.join(home,'batch.json')
    writeFileSync(batch,JSON.stringify({defaults:job,jobs:[{name:'A'},{name:'B'}]}))
    const plan=await run({source:batch,task:'batchAnalyze'})
    assert.equal(plan.passed,2);assert.equal(plan.results[0].status,'ANALYSIS')
    assert.ok(JSON.parse(await runner.execute('verify',{run:plan.results[0].out})).intact)
    await assert.rejects(runner.execute('verify',{run:home}),/PATH/)
    const linked=path.join(env.outputRoot,'link')
    const outside=path.join(home,'outside')
    mkdirSync(outside)
    symlinkSync(outside,linked,process.platform==='win32'?'junction':'dir')
    await assert.rejects(runner.execute('verify',{run:linked}),/PATH/)
    writeFileSync(prod.meta,'{}')
    await assert.rejects(runner.execute('verify',{run:prod.out}),/VERIFY/)
  } finally { runner.stop(); cleanup(home) }
})

test('T0143 晚到注册：tools 初始 undefined，轮询等到后自动注册 4 个（2026-12-22）', async () => {
  const defs: Array<Record<string, unknown>> = []
  let arrived = false
  const handle = startT0143({
    get(n, optional) {
      assert.equal(optional, true)
      if (n === 'tools') {
        return arrived ? { register(d: Record<string, unknown>) { defs.push(d); return () => undefined } } : undefined
      }
      return undefined
    },
  }, { dshHome: project, log })
  try {
    assert.equal(handle.probe.tools, 'no-tools')
    arrived = true
    await new Promise((resolve) => setTimeout(resolve, 650))
    assert.deepEqual(defs.map((d) => d.name), ['sprite_t0143_guide', 'sprite_t0143_doctor', 'sprite_t0143_run', 'sprite_t0143_verify'])
    assert.equal(handle.probe.tools, 'registered(4)')
  } finally {
    handle.stop()
  }
})
