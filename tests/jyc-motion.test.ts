import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startJycMotion } from '../src/jyc-motion/start.js'
import { buildJycMotionTools } from '../src/jyc-motion/tools.js'
import { createMotionRunner } from '../src/jyc-motion/service.js'

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const assets = path.join(project, 'assets', 'jyc-motion-t0147')
const log = () => {}
const sha8 = (text: string) => createHash('sha256').update(readFileSync(text)).digest('hex').slice(0, 8).toUpperCase()

test('jyc-motion agent 通道：A3+T0153.R3c.Take1 资产完整且无全局技能/提示词注入', () => {
  const manifest = JSON.parse(readFileSync(path.join(assets, 'manifest.json'), 'utf8')) as { version: string; files: Array<{ path: string; bytes: number; sha256: string }> }
  assert.equal(manifest.version, '1.3.0+T0153.R3c.Take1')
  assert.equal(manifest.files.length, 756)
  for (const rel of [
    'jyc-motion/SKILL.md', 'jyc-motion/scripts/motion.cjs', 'jyc-motion/scripts/wardrobe.cjs',
    'jyc-motion/scripts/skin-cut.mjs', 'jyc-motion/scripts/film.cjs', 'jyc-motion/scripts/film-test.mjs',
    'jyc-motion/scripts/sprite-source.cjs', 'projects/dragonfilm/bake.py', 'projects/dragonfilm/armory.py',
    'jyc-motion/references/wardrobe.md', 'jyc-motion/references/film.md', 'jyc-motion/references/film-strands.md',
    'jyc-motion/assets/wardrobe/baseline.json', 'jyc-motion/assets/armament.js',
    'jyc-motion/vendor/dsh-dev-kit-dafeiyu/sha256.json', 'examples/viewer/idle/index.html', 'manifest.json',
  ]) {
    assert.ok(existsSync(path.join(assets, rel)), '缺少 A3+T0153.R3c 资产 ' + rel)
  }
  assert.equal(sha8(path.join(assets, 'jyc-motion', 'SKILL.md')), '2DA8BD49', 'Take1 SKILL.md SHA8')
  assert.equal(sha8(path.join(assets, 'jyc-motion', 'references', 'film.md')), '158E3EB0', 'film.md 与交接 SHA8 一致')
  assert.equal(sha8(path.join(assets, 'jyc-motion', 'scripts', 'film.cjs')), '74FF39B0', 'film.cjs 与 S1 一致')
  assert.equal(sha8(path.join(assets, 'jyc-motion', 'scripts', 'sprite-source.cjs')), 'DA720109', 'sprite-source.cjs 与 S1 一致')
  assert.equal(sha8(path.join(assets, 'jyc-motion', 'scripts', 'motion.cjs')), 'E6067363', '新版 motion.cjs 一致')
  const skill = readFileSync(path.join(assets, 'jyc-motion', 'SKILL.md'), 'utf8')
  assert.match(skill, /HappyWan/)
  assert.match(skill, /日常生产默认走原视频流程/)
  assert.match(skill, /低成本兜底/)
  assert.match(skill, /references\/wardrobe\.md/)
  assert.equal(sha8(path.join(assets, 'jyc-motion', 'references', 'wardrobe.md')), '1A84ADFE')
  assert.equal(sha8(path.join(assets, 'examples', 'viewer', 'idle', 'index.html')), '3ECADCAE', '随包验收台实例与交接一致')
  assert.ok(readFileSync(path.join(project, 'src', 'jyc-motion', 'start.ts'), 'utf8').indexOf('systemPrompt') < 0, '新域不加系统提示段')
})

test('jyc_motion_guide：按需读内置 SKILL 与各 reference，默认 skill', async () => {
  const runner = buildJycMotionTools(createMotionRunner(assets, project))
  assert.deepEqual(runner.map((t: { name: string }) => t.name), ['jyc_motion_guide', 'jyc_motion_run'])
  const guide = runner[0] as { execute: (args: Record<string, unknown>) => Promise<string>; parameters: { properties: Record<string, unknown> }; timeoutMs: number }
  const run = runner[1] as { execute: (args: Record<string, unknown>) => Promise<string>; parameters: { required: string[] }; timeoutMs: number }
  assert.deepEqual(run.parameters.required, ['command'])
  assert.equal(run.timeoutMs, 900_000)
  assert.equal(await guide.execute({}), readFileSync(path.join(assets, 'jyc-motion', 'SKILL.md'), 'utf8'))
  assert.equal(await guide.execute({ topic: 'commands' }), readFileSync(path.join(assets, 'jyc-motion', 'references', 'commands.md'), 'utf8'))
  assert.equal(await guide.execute({ topic: 'viewer' }), readFileSync(path.join(assets, 'jyc-motion', 'references', 'viewer.md'), 'utf8'))
  assert.equal(await guide.execute({ topic: 'wardrobe' }), readFileSync(path.join(assets, 'jyc-motion', 'references', 'wardrobe.md'), 'utf8'))
  assert.equal(await guide.execute({ topic: 'take' }), readFileSync(path.join(assets, 'jyc-motion', 'references', 'take.md'), 'utf8'))
  assert.equal(await guide.execute({ topic: 'film' }), readFileSync(path.join(assets, 'jyc-motion', 'references', 'film.md'), 'utf8'))
  assert.equal(await guide.execute({ topic: 'film-strands' }), readFileSync(path.join(assets, 'jyc-motion', 'references', 'film-strands.md'), 'utf8'))
  await assert.rejects(() => guide.execute({ topic: '../outside' }), /可用值/)
})

test('jyc_motion_run：默认自动准备 DSH_HOME 工作副本并跑通 check（756/756，errors=[]）与 skin/film help', async () => {
  const home = mkdtempSync(path.join(path.dirname(project), '.jyc-motion-test-'))
  const runner = createMotionRunner(assets, home)
  try {
    const raw = await runner.execute('run', { command: 'check' })
    const result = JSON.parse(raw) as { ok: boolean; command: string; projectRoot: string; stdout: string }
    assert.equal(result.ok, true)
    assert.equal(result.command, 'check')
    assert.equal(result.projectRoot, path.join(home, 'storages', 'dsh-dev-kit-dafeiyu', 'jyc-motion', 'project-1.3.0_T0153.R3c.Take1'))
    assert.match(result.stdout, /verified /)
    assert.match(result.stdout, /"checked":756/)
    assert.match(result.stdout, /"errors":\[\]/)
    assert.ok(existsSync(path.join(result.projectRoot, 'examples', 'viewer', 'idle', 'index.html')))
    assert.equal(sha8(path.join(result.projectRoot, 'jyc-motion', 'SKILL.md')), '2DA8BD49', '工作副本种子来自新版资产')
    assert.ok(existsSync(path.join(result.projectRoot, 'projects', 'dragonfilm', 'bake.py')))
    const skinRaw = await runner.execute('run', { command: 'skin', args: ['help'] })
    const skin = JSON.parse(skinRaw) as { ok: boolean; command: string; stdout: string }
    assert.equal(skin.ok, true)
    assert.equal(skin.command, 'skin')
    assert.match(skin.stdout, /skin fork/)
    assert.match(skin.stdout, /skin export/)
    const filmRaw = await runner.execute('run', { command: 'film', args: ['help'] })
    const film = JSON.parse(filmRaw) as { ok: boolean; command: string; stdout: string }
    assert.equal(film.ok, true)
    assert.equal(film.command, 'film')
    assert.match(film.stdout, /film check/)
    assert.match(film.stdout, /film sample/)
    const job=path.join(home,'动作.json')
    writeFileSync(job,JSON.stringify({rig:path.join(assets,'examples/attack/original/rig/jyc-attack.json'),range:[14,26],budget:6}))
    const take=JSON.parse(await runner.execute('run',{command:'take',args:[job,'testcut']}))
    const sheet=JSON.parse(take.stdout)
    assert.equal(sheet.frames,13)
    assert.equal(sheet.drawings,6)
    assert.deepEqual(sheet.hits,[24])
    assert.ok(existsSync(sheet.html))
    await assert.rejects(runner.execute('run',{command:'take',args:[job,'testcut']}),/existing output/)
  } finally {
    runner.stop()
    rmSync(home, { recursive: true, force: true })
  }
})

test('jyc_motion_run：未知参数/命令与相对路径明确拒绝；指南不写全局技能目录', async () => {
  const home = mkdtempSync(path.join(path.dirname(project), '.jyc-motion-test-'))
  const runner = createMotionRunner(assets, home)
  try {
    await assert.rejects(() => runner.execute('run', { command: 'nope' }), /command 必须是/)
    await assert.rejects(() => runner.execute('run', { command: 'help', bad: 1 }), /未知参数 bad/)
    await assert.rejects(() => runner.execute('run', { command: 'help', project: 'relative/path' }), /绝对路径/)
    await assert.rejects(() => runner.execute('run', { command: 'help', args: 'not-array' }), /字符串数组/)
    const help = JSON.parse(await runner.execute('run', { command: 'help' })) as { ok: boolean; stdout: string }
    assert.equal(help.ok, true)
    assert.match(help.stdout, /doctor\|inventory\|baseline/)
  } finally {
    runner.stop()
    rmSync(home, { recursive: true, force: true })
  }
})

test('jyc-motion 软挂载（同步 + 晚到 tools 轮询），无 systemPrompt/技能安装，stop 幂等', async () => {
  const calls: string[] = []
  const defs: Array<Record<string, unknown>> = []
  let disposed = 0
  const handle = startJycMotion({
    get(n: string, optional: true) {
      calls.push(n)
      assert.equal(optional, true)
      return { register(d: Record<string, unknown>) { defs.push(d); return () => { disposed++ } } }
    },
  }, { dshHome: project, log })
  assert.deepEqual(calls, ['tools'])
  assert.deepEqual(defs.map((d) => d.name), ['jyc_motion_guide', 'jyc_motion_run'])
  assert.equal(handle.probe.tools, 'registered(2)')
  handle.stop(); handle.stop(); assert.equal(disposed, 2)

  // tools 晚到：先 undefined，后到达后轮询注册
  let arrived = false
  const lateDefs: string[] = []
  const late = startJycMotion({
    get(n: string, optional: true) {
      if (n === 'tools' && optional) return arrived ? { register(d: Record<string, unknown>) { lateDefs.push(String(d.name)); return () => undefined } } : undefined
      return undefined
    },
  }, { dshHome: project, log })
  try {
    assert.equal(late.probe.tools, 'no-tools')
    arrived = true
    await new Promise((resolve) => setTimeout(resolve, 650))
    assert.deepEqual(lateDefs, ['jyc_motion_guide', 'jyc_motion_run'])
    assert.equal(late.probe.tools, 'registered(2)')
  } finally {
    late.stop()
  }
})
