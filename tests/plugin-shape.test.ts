/**
 * plugin-shape.test —— **拆包之后**新增的判据（本体仓里没有这三条）。
 *
 * 拆成独立插件之后，有三件事不再由本体代管，漏了不会有任何报错：
 *   1. 房间 id/label —— 宿主按 `id` 索引、按 `label` 建 tab，写错就是"设置页里没有这一栏"；
 *   2. skill 安装 —— 本体那套 installer 没跟过来，用户重启后 `dafeiyu-sprite` 就消失了；
 *   3. 工具页路由 —— 路径必须仍是 `/plugins/dafeiyu-sprite/`（收藏、文档、既有 e2e 都指着它）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { SPRITE_ROOM, SPRITE_PAGE_PATH, waitForRooms } from '../src/room-spec.js'
import { installBundledSkills, verifySkillInstall, SPRITE_SKILL_NAME } from '../src/sprite/skill.js'
import { SPRITE_PAGE_ROUTE, spritePageHandler } from '../src/sprite/routes.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PAGE = path.join(ROOT, 'assets', 'sprite', 'sprite-tool.html')
const SKILL_ASSETS = path.join(ROOT, 'assets', 'skills', SPRITE_SKILL_NAME)

test('房间形状：id=sprite / label=序列帧 / order=60，且拿不到注册表时静默放弃', async () => {
  assert.equal(SPRITE_ROOM.id, 'sprite')
  assert.equal(SPRITE_ROOM.label, '序列帧')
  assert.equal(SPRITE_ROOM.order, 60)
  // node 侧没有 `dafeiyu:rooms-ready` 这套宿主注册表：必须静默返回 undefined，不许抛。
  assert.equal(await waitForRooms(10), undefined)
  // 浏览器半引用的就是这份常量；工具页路径不许改（收藏/文档/e2e 都指着它）。
  assert.equal(SPRITE_PAGE_PATH, '/plugins/dafeiyu-sprite/')
})

test('三处 name 一致：package.json / cordis.patch.yml / client 入口（+ 产物外壳）', () => {
  const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { name: string }
  assert.equal(pkg.name, 'dsh-dev-kit-dafeiyu')
  const patch = readFileSync(path.join(ROOT, 'cordis.patch.yml'), 'utf8')
  assert.ok(patch.includes(`'${pkg.name}'`), 'cordis.patch.yml 的 name 与包名不一致：插件不会激活')
  const clientSource = readFileSync(path.join(ROOT, 'src', 'client', 'main.ts'), 'utf8')
  assert.match(
    clientSource,
    new RegExp(`export const name = '${pkg.name}'`),
    'src/client/main.ts 的 export const name 与包名不一致：界面半边会静默不挂载',
  )
  // 产物：dist/bundle/client.cjs 的外壳 id 也必须等于包名（按 loader entry 名索引）。
  const bundle = readFileSync(path.join(ROOT, 'dist', 'bundle', 'client.cjs'), 'utf8')
  assert.ok(bundle.includes(`id: ${JSON.stringify(pkg.name)}`), 'client.cjs 外壳 id 与包名不一致')
})

test('skill 安装幂等：跑两次结果一致（按内容指纹），包内文档变了才重铺，装完自检过', () => {
  const home = mkdtempSync(path.join(tmpdir(), 'devkit-skill-home-'))
  const assets = mkdtempSync(path.join(tmpdir(), 'devkit-skill-assets-'))
  try {
    // 用**真材实料**（包里的 dafeiyu-sprite）装到一个临时 skill 根目录，不碰用户目录。
    cpSync(SKILL_ASSETS, path.join(assets, SPRITE_SKILL_NAME), { recursive: true })
    const first = installBundledSkills({ dshHome: home, assetsRoot: assets, version: '0.1.0', log: () => {} })
    assert.ok(first.ok, first.reason ?? '第一次安装失败')
    assert.deepEqual(first.installed, [SPRITE_SKILL_NAME])
    const target = path.join(home, 'skills', SPRITE_SKILL_NAME)
    const skillFile = path.join(target, 'SKILL.md')
    const body = readFileSync(skillFile, 'utf8')
    assert.ok(body.length > 500, 'SKILL.md 没铺过去')

    // ① 第二次：内容没变 ⇒ 一个都不重铺，且磁盘上的字节不变（不是"重铺成全同内容"就算过）。
    const stampFile = path.join(target, '.dafeiyu-skill-version')
    const before = readFileSync(stampFile, 'utf8')
    const second = installBundledSkills({ dshHome: home, assetsRoot: assets, version: '0.1.0', log: () => {} })
    assert.ok(second.ok, second.reason ?? '第二次安装失败')
    assert.deepEqual(second.installed, [], '内容没变就不该重铺')
    assert.equal(readFileSync(skillFile, 'utf8'), body)
    assert.equal(readFileSync(stampFile, 'utf8'), before, '没有重铺就不该改写版本标记')

    // ② 只改版本号、内容不动 ⇒ 依然不重铺（指纹判据，不是版本判据）。
    assert.deepEqual(
      installBundledSkills({ dshHome: home, assetsRoot: assets, version: '9.9.9', log: () => {} }).installed,
      [],
      '只改版本号不该重铺：改一句文档不该逼着发一版',
    )

    // ③ 包内内容变了 ⇒ 必须重铺，且装完自检通过（文件在 + 内容与包内一致）。
    writeFileSync(path.join(assets, SPRITE_SKILL_NAME, 'SKILL.md'), `${body}\n<!-- touched -->\n`, 'utf8')
    const third = installBundledSkills({ dshHome: home, assetsRoot: assets, version: '9.9.9', log: () => {} })
    assert.ok(third.ok, third.reason ?? '内容变了却没重铺')
    assert.deepEqual(third.installed, [SPRITE_SKILL_NAME])
    assert.ok(readFileSync(skillFile, 'utf8').includes('touched'), '内容变了必须整份重铺')

    // ④ 自检本身是活的：把 references 删掉一份，它必须报"没铺到"。
    const ref = readdirSync(path.join(target, 'references'))[0]!
    rmSync(path.join(target, 'references', ref))
    const check = verifySkillInstall({ assetsRoot: path.join(assets, SPRITE_SKILL_NAME), targetDir: target })
    assert.equal(check.ok, false)
    assert.ok(check.problems.some((line) => line.includes('没铺到')), `自检没说清缺什么：${check.problems.join(';')}`)
  } finally {
    rmSync(home, { recursive: true, force: true })
    rmSync(assets, { recursive: true, force: true })
  }
})

interface Reply {
  status: number
  body: string
  headers: Record<string, unknown>
}

function response(): { res: ServerResponse; reply: () => Reply } {
  const captured: Reply = { status: 0, body: '', headers: {} }
  const res = {
    writeHead(status: number, headers?: Record<string, unknown>) {
      captured.status = status
      captured.headers = { ...(headers ?? {}) }
      return res
    },
    end(chunk?: unknown) {
      captured.body = typeof chunk === 'string' ? chunk : Buffer.isBuffer(chunk) ? chunk.toString('utf8') : ''
      return res
    },
  } as unknown as ServerResponse
  return { res, reply: () => captured }
}

test('工具页路由仍是 /plugins/dafeiyu-sprite/：环回 GET 返回真 HTML（文件在、路径没改）', () => {
  assert.equal(SPRITE_PAGE_ROUTE, '/plugins/dafeiyu-sprite/')
  assert.equal(SPRITE_PAGE_ROUTE, SPRITE_PAGE_PATH, '路由常量与房间入口的路径必须同一个')
  assert.ok(statSync(PAGE).size > 100_000, '工具页不该是空壳')
  const handler = spritePageHandler({ toolHtmlPath: PAGE, log: () => {} })
  const ok = response()
  handler(
    { method: 'GET', url: SPRITE_PAGE_ROUTE, headers: { host: '127.0.0.1:55627' } } as unknown as IncomingMessage,
    ok.res,
  )
  const reply = ok.reply()
  assert.equal(reply.status, 200)
  assert.match(String(reply.headers['Content-Type']), /text\/html/)
  assert.ok(reply.body.includes('<title>序列帧精灵图工具</title>'), '返回的不是真工具页')
  assert.ok(reply.body.includes('spriteScanPrimitives'), '页内原语不在：agent 侧的工具会集体失效')
  // 非环回必须继续被挡住（拆包时最容易顺手把这条守卫丢掉）。
  const hostile = response()
  handler(
    { method: 'GET', url: SPRITE_PAGE_ROUTE, headers: { host: 'evil.example.com' } } as unknown as IncomingMessage,
    hostile.res,
  )
  assert.equal(hostile.reply().status, 403)
})
