import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRunner } from './service.js'
import { buildT0143Tools } from './tools.js'

interface Context {
  get?: (key: string, optional: true) => unknown
}
interface Options {
  dshHome: string
  log: (message: string, fields?: Record<string, string>) => void
  assetDir?: string
}

export function startT0143(ctx: Context, deps: Options) {
  // Resolves from both dist/bundle/index.js and dist/src/sprite-t0143/start.js.
  const here = path.dirname(fileURLToPath(import.meta.url))
  const root = path.resolve(here, path.basename(here) === 'bundle' ? '../..' : '../../..')
  const service = createRunner(deps.assetDir ?? path.join(root, 'assets', 'sprite-t0143'), deps.dshHome)
  const probe: Record<string, string> = {}
  const releases: Array<() => unknown> = []
  let stopped = false
  let toolsRegistered = false
  let toolTimer: ReturnType<typeof setInterval> | undefined
  const table = buildT0143Tools(service)
  const logFailure = () => {
    try { deps.log('自动序列帧工具挂载异常', probe) } catch { /* best effort */ }
  }
  const tryToolsOnce = (): boolean => {
    if (toolsRegistered || stopped) return toolsRegistered
    try {
      const tools = ctx.get?.('tools', true) as { register?: (definition: Record<string, unknown>) => unknown } | undefined
      if (typeof tools?.register === 'function') {
        const failed: string[] = []
        for (const tool of table) {
          try {
            const release = tools.register(tool)
            if (typeof release === 'function') releases.push(release as () => unknown)
          } catch (e) {
            failed.push(tool.name + ' ' + String(e).slice(0, 100))
          }
        }
        toolsRegistered = true
        probe.tools = failed.length ? 'failed: ' + failed.join(', ') : 'registered(' + table.length + ')'
        return true
      }
      if (probe.tools === undefined) probe.tools = 'no-tools'
      return false
    } catch (e) {
      probe.tools = 'threw: ' + String(e).slice(0, 140)
      return false
    }
  }
  tryToolsOnce()
  if (!toolsRegistered) {
    let attempts = 0
    try {
      toolTimer = setInterval(() => {
        attempts += 1
        if (stopped || toolsRegistered) {
          if (toolTimer !== undefined) clearInterval(toolTimer)
          return
        }
        if (tryToolsOnce()) {
          if (toolTimer !== undefined) clearInterval(toolTimer)
          return
        }
        if (attempts >= 60) {
          if (toolTimer !== undefined) clearInterval(toolTimer)
          probe.tools = (probe.tools ?? 'none') + ' (poll gave up after ' + attempts + ')'
          logFailure()
        }
      }, 500)
      ;(toolTimer as unknown as { unref?: () => void }).unref?.()
    } catch (e) {
      probe['pollThrew:tools'] = String(e).slice(0, 160)
    }
  }
  if (toolsRegistered && !(probe.tools ?? '').startsWith('registered')) logFailure()
  return { probe, stop() {
    if (stopped) return
    stopped = true
    if (toolTimer !== undefined) {
      clearInterval(toolTimer)
      toolTimer = undefined
    }
    try { service.stop() } catch { /* isolate worker failures */ }
    for (const release of releases.reverse()) {
      try { void Promise.resolve(release()).catch(() => undefined) } catch { /* host may have removed it */ }
    }
  } }
}
