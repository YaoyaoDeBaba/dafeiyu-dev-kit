/**
 * dsh-dev-kit-dafeiyu —— 「大肥鱼」序列帧工具（sprite_*）的**宿主侧**入口。
 *
 * 这个包是从 `dsh-remote-dafeiyu`（大肥鱼本体）里整块拆出来的独立插件：
 * 20 个 `sprite_*` 工具 + 工具页 `/plugins/dafeiyu-sprite/` + `dafeiyu-sprite` skill。
 *
 * 它**不依赖本体**：装到一台没有大肥鱼的机器上也能用；同时和本体一起装着也不冲突
 * （路由路径与工具名都还是原来那套，所以二选一即可，别两个都装——重复注册由宿主去重/报错）。
 *
 * 三条纪律（与本体、与 `dsh-avatar-dafeiyu` 一致）：
 *   1. `apply()` **绝不向外抛**：宿主加载 bundle 时抛出会让整个 profile 起不来；
 *   2. 每个内核面都**软探测**（`ctx.get(name, true)`，第二个参数必须是 `true`）；
 *   3. 停机能重入、失败只吞不抛。
 *
 * ⚠️ 刻意**不导出 `inject`**（连 `{required:[],optional:[…]}` 也别写）：
 * 2026-11-13 实测那种写法会让宿主 fiber 永远停在 `fiberPhase:"pending"`，
 * 表现是"插件装上了但不干活"。软探测 + 事件兜底才是对的。
 */
import path from 'node:path'
import { startSprite, type SpriteHandle } from './sprite/start.js'
import { startT0143 } from './sprite-t0143/start.js'
import { startJycMotion } from './jyc-motion/start.js'

interface LooseContext {
  get?: (name: string, strict?: boolean) => unknown
  inject?: (names: string[], callback: (scoped: unknown) => void) => void
  effect?: (factory: () => (() => void) | void) => void
  on?: (event: string, listener: () => void) => void
}

/** `DSH_HOME`（或 `~/.dsh`）—— 与大肥鱼本体 `resolveDshHome` 同一套派生规则。 */
export function resolveDshHome(env: NodeJS.ProcessEnv = process.env): string {
  const explicit = (env.DSH_HOME ?? '').trim()
  if (explicit !== '') return explicit
  const home = (env.USERPROFILE ?? env.HOME ?? '').trim()
  return home === '' ? path.join('.') : path.join(home, '.dsh')
}

export function apply(ctx: LooseContext): void {
  const log = (message: string, fields?: Record<string, string | number | boolean | undefined>): void => {
    try {
      // eslint-disable-next-line no-console
      console.log(`[dev-kit] ${message}`, fields ?? '')
    } catch {
      /* 日志不许抛 */
    }
  }

  let handle: SpriteHandle | undefined
  try {
    handle = startSprite(ctx as never, { dshHome: resolveDshHome(process.env), log })
    // probe 里每个内核面都有一条结果，排错时先看它（/plugins/dafeiyu-sprite/ 空白的典型原因）。
    log('序列帧工具已接线', { probe: JSON.stringify(handle.probe) })
  } catch (error) {
    handle = undefined
    log('序列帧工具起不来（不影响其它插件）', {
      message: String((error as Error)?.message ?? error).slice(0, 200),
    })
  }

  // Independent lifecycle. No skill installer, prompt section or native dependency at startup.
  let pipeline: ReturnType<typeof startT0143> | undefined
  try {
    pipeline = startT0143(ctx, { dshHome: resolveDshHome(), log })
    log('自动序列帧工具接线', pipeline.probe)
  } catch (error) {
    log('自动序列帧工具未挂载', { message: String(error).slice(0, 200) })
  }

  // Agent-only skeletal animation tools; no UI, no global skill install, no prompt section.
  let motion: ReturnType<typeof startJycMotion> | undefined
  try {
    motion = startJycMotion(ctx, { dshHome: resolveDshHome(), log })
    log('骨骼动画工具接线', motion.probe)
  } catch (error) {
    log('骨骼动画工具未挂载', { message: String(error).slice(0, 200) })
  }

  const stop = (): void => {
    try { pipeline?.stop() } catch { /* 不阻塞原工具停机 */ }
    try { motion?.stop() } catch { /* 不阻塞原工具停机 */ }
    try {
      handle?.stop()
    } catch {
      /* 停止不许抛 */
    }
  }

  // 生命周期：优先 effect（cordis 的标准写法），退而求其次挂 dispose 事件。
  try {
    if (typeof ctx.effect === 'function') {
      ctx.effect(() => stop)
    } else if (typeof ctx.on === 'function') {
      ctx.on('dispose', stop)
    }
  } catch {
    /* ignore */
  }
}
