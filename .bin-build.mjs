/**
 * 一键构建：tsc（宿主侧 + 类型检查客户端）→ esbuild（宿主 bundle + 浏览器半 shell）。
 *
 * 与 `dsh-avatar-dafeiyu/.bin-build.mjs` 同源（也就是本体 `scripts/bundle-plugin.mjs` 的简化版）。
 * 三条硬约束（写错的表现都是"看起来装好了、就是不工作"）：
 *   1. `client.cjs` 必须裹在 `window.__ModuleLoader__.load({ id, factory })` 里，
 *      且 `id` **等于包名**——`@deepseek-ai/dsh-client-modules` 按 loader entry 名索引；
 *   2. 宿主侧 externals 只放宿主注入的东西（`cordis`、`@deepseek-ai/*`），打进包会双实例；
 *   3. **三处 name 必须一致**：package.json / cordis.patch.yml / client 入口（`src/client/main.ts`）。
 *      不一致时的症状各不相同（patch 里对不上 = 插件不激活；client 里对不上 = 界面静默缺失），
 *      所以在构建时就判死，别留给装机现场去猜。
 *
 * `ws`（CDP 客户端）是**内联**进 bundle 的，跟本体一致：装进 profile 之后不该再要求 node_modules。
 * 代价是它进 ESM 时会带 `require('crypto')` 这类 CJS 调用，esbuild 会换成"运行期抛错"的兜底，
 * 所以下面那段 `createRequire` 不是可选优化——本体烟测里插件加载即崩过一次。
 */
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const ROOT = here
const OUT_DIR = path.join(ROOT, 'dist', 'bundle')
const OUT_FILE = path.join(OUT_DIR, 'index.js')
const CLIENT_OUT = path.join(OUT_DIR, 'client.cjs')
const PKG = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const BUNDLE_ID = PKG.name

// ── 三处 name 一致性（构建期判死）──
const patchText = readFileSync(path.join(ROOT, 'cordis.patch.yml'), 'utf8')
if (!patchText.includes(`name: '${BUNDLE_ID}'`) && !patchText.includes(`name: "${BUNDLE_ID}"`)) {
  console.error(`[build] cordis.patch.yml 里的 name 不是 ${BUNDLE_ID}：插件不会激活`)
  process.exit(1)
}
const clientSource = readFileSync(path.join(ROOT, 'src', 'client', 'main.ts'), 'utf8')
if (!new RegExp(`export const name = ['"]${BUNDLE_ID}['"]`).test(clientSource)) {
  console.error(`[build] src/client/main.ts 的 export const name 不是 ${BUNDLE_ID}：界面半边会静默不挂载`)
  process.exit(1)
}
// 工具页是运行时读盘的文件（不是 bundle 进去的），漏进仓库就是"路由 404"。
const toolHtml = path.join(ROOT, 'assets', 'sprite', 'sprite-tool.html')
if (!existsSync(toolHtml)) {
  console.error(`[build] 缺工具页 ${path.relative(ROOT, toolHtml)}：/plugins/dafeiyu-sprite/ 会 500，20 个工具也不会注册`)
  process.exit(1)
}

const tsc = path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc')
console.log('[build] tsc (host + tests)')
execFileSync(process.execPath, [tsc, '-p', 'tsconfig.json'], { stdio: 'inherit', cwd: ROOT })
console.log('[build] tsc --noEmit (client typecheck)')
execFileSync(process.execPath, [tsc, '--noEmit', '-p', 'tsconfig.client.json'], { stdio: 'inherit', cwd: ROOT })

const { default: esbuild } = await import(
  pathToFileURL(createRequire(path.join(ROOT, 'package.json')).resolve('esbuild')).href
)

rmSync(OUT_DIR, { recursive: true, force: true })
mkdirSync(OUT_DIR, { recursive: true })

await esbuild.build({
  entryPoints: [path.join(ROOT, 'src', 'index.ts')],
  outfile: OUT_FILE,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  sourcemap: false,
  minify: false,
  external: ['cordis', '@deepseek-ai/*', 'bufferutil', 'utf-8-validate'],
  // 产物是 ESM，内联进来的 `ws` 是 CJS：补一句真 require（否则运行期 "Dynamic require is not supported"）。
  banner: {
    js: "import { createRequire as __devkitCreateRequire } from 'node:module';const require = __devkitCreateRequire(import.meta.url);",
  },
  logLevel: 'warning',
})

await esbuild.build({
  entryPoints: [path.join(ROOT, 'src', 'client', 'main.ts')],
  outfile: CLIENT_OUT,
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  target: 'chrome120',
  sourcemap: false,
  minifyWhitespace: true,
  minifySyntax: true,
  minifyIdentifiers: false,
  logLevel: 'warning',
  banner: {
    js:
      `window.__ModuleLoader__.load({\n` +
      `  id: ${JSON.stringify(BUNDLE_ID)},\n` +
      `  factory: (require) => {\n` +
      `    var module = { exports: {} };\n` +
      `    var exports = module.exports;\n`,
  },
  footer: {
    js: `\n    return module.exports;\n  },\n});\n`,
  },
})

const clientText = readFileSync(CLIENT_OUT, 'utf8')
const shape = [
  [clientText.startsWith('window.__ModuleLoader__.load({'), '外壳开头不是 __ModuleLoader__.load'],
  [clientText.includes(`id: ${JSON.stringify(BUNDLE_ID)}`), `外壳里的 id 不是 ${BUNDLE_ID}`],
  [clientText.trimEnd().endsWith('});'), '外壳结尾没闭合'],
]
for (const [ok, message] of shape) {
  if (!ok) {
    console.error(`[build] ${message}：client.cjs 外壳拼错，装上去会让 web boot 失败`)
    process.exit(1)
  }
}

console.log(
  `[build] index.js ${(statSync(OUT_FILE).size / 1024).toFixed(0)} KB、client.cjs ${(statSync(CLIENT_OUT).size / 1024).toFixed(0)} KB（id=${BUNDLE_ID}）`,
)
