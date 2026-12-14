/**
 * routes-auth.test —— 浏览器直连的路由必须显式声明 `auth: 'anonymous'`。
 *
 * 背景：DSH 0.3.0 的 `@deepseek-ai/dsh-host-webserver` 给 `register` 加了准入
 * `auth: 'anonymous' | 'required' | 'deny'`，**缺省 required**；没有准入 peer 时
 * required 直接 401/503。工具页 /plugins/dafeiyu-sprite/ 是用户在浏览器里直接打开的，
 * 不声明 anonymous 就是「打不开 / Failed to fetch」。
 *
 * 两道判据：
 * 1. 静态：源码里每条 webServer 注册调用都写了 auth（扫描器断了会因条数不足报错）；
 * 2. 运行期：起一次 startSprite，假 webServer 收到的注册项必须是 anonymous。
 *
 * 准入只是第一层；真正的防线在 handler 里（sprite/routes.ts：hostIsLoopback +
 * originIsLoopbackOrAbsent + CORS/preflight）。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startSprite } from '../src/sprite/start.js'
import { SPRITE_PAGE_ROUTE } from '../src/sprite/routes.js'

interface RegisteredRoute {
  kind: string
  path: string
  auth?: string
  handler: unknown
}

test('运行期：工具页路由声明 auth: anonymous', () => {
  const home = mkdtempSync(path.join(tmpdir(), 'devkit-auth-'))
  const routes: RegisteredRoute[] = []
  try {
    const file = path.join(home, 'sprite-tool.html')
    writeFileSync(file, '<html></html>', 'utf8')
    const handle = startSprite(
      {
        get<T>(name: string, optional: true): T | undefined {
          if (name === 'webServer' && optional) {
            return {
              register(route: RegisteredRoute) {
                routes.push(route)
                return () => undefined
              },
            } as T
          }
          if (name === 'tools' && optional) return { register: () => undefined } as T
          if (name === 'systemPrompt' && optional) return { section: () => undefined } as T
          return undefined
        },
        inject() {
          return () => undefined
        },
      } as never,
      { dshHome: home, log: () => undefined, toolHtmlPath: file },
    )
    try {
      assert.equal(handle.probe.routes, 'registered', '路由要挂上（挂不上这条判据就空转）')
      assert.deepEqual(routes.map((route) => route.path), [SPRITE_PAGE_ROUTE])
      for (const route of routes) {
        assert.equal(route.kind, 'exact')
        assert.equal(route.auth, 'anonymous', `${route.path} 必须显式 anonymous（缺省 required 会被 401/503）`)
        assert.equal(typeof route.handler, 'function')
      }
    } finally {
      handle.stop()
    }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** 本仓源码根（dist/tests/*.test.js → ../../src）。 */
const SRC_ROOT = fileURLToPath(new URL('../../src', import.meta.url))

/** 递归列出源码文件（只扫 .ts；dist 与 node_modules 不在 src 下，天然排除）。 */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = `${dir}/${entry.name}`
    if (entry.isDirectory()) return sourceFiles(full)
    return entry.name.endsWith('.ts') ? [full] : []
  })
}

/** 从 `(` 开始按括号配平截取实参文本（跳过字符串与注释，别被 handler 里的括号骗了）。 */
function argsAt(text: string, openParen: number): string {
  let depth = 0
  let quote = ''
  for (let i = openParen; i < text.length; i += 1) {
    const ch = text[i]
    if (quote !== '') {
      if (ch === '\\') i += 1
      else if (ch === quote) quote = ''
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i += 1
      continue
    }
    if (ch === '/' && text[i + 1] === '*') {
      i += 2
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i += 1
      i += 1
      continue
    }
    if (ch === '(') depth += 1
    else if (ch === ')') {
      depth -= 1
      if (depth === 0) return text.slice(openParen + 1, i)
    }
  }
  return text.slice(openParen + 1)
}

export interface Registration {
  file: string
  name: string
  args: string
}

/**
 * 扫出所有 webServer 注册调用（register / registerFallback / registerUpgrade）。
 * 接收者只认 webServer / web!（本仓挂宿主的两种写法）；工具的 `tools.register` 不算。
 */
export function registrations(): Registration[] {
  const pattern = /(?:\bwebServer|\bweb)\s*[!?]?\s*\.\s*(register(?:Fallback|Upgrade)?)\s*\(/g
  const found: Registration[] = []
  for (const file of sourceFiles(SRC_ROOT)) {
    const text = readFileSync(file, 'utf8')
    for (const match of text.matchAll(pattern)) {
      const name = String(match[1])
      const openParen = (match.index ?? 0) + match[0].length - 1
      found.push({ file: file.slice(SRC_ROOT.length), name, args: argsAt(text, openParen) })
    }
  }
  return found
}

test('静态判据：每条 webServer 注册调用都显式声明 auth（不许赖缺省 required）', () => {
  const calls = registrations()
  assert.ok(
    calls.length >= 1,
    `注册调用只扫到 ${calls.length} 处（应当 >= 1）：扫描器认不出接收者时这条例就空转了，先修扫描器`,
  )
  const missing = calls.filter((call) => !/\bauth\s*:/.test(call.args))
  assert.deepEqual(
    missing.map((call) => `${call.file} → ${call.name}(...)`),
    [],
    "DSH 0.3.0 起 register 的准入缺省是 required：浏览器能打到的路由必须显式 auth: 'anonymous'",
  )
})
