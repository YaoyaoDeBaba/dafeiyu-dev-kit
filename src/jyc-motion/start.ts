import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createMotionRunner } from './service.js'
import { buildJycMotionTools } from './tools.js'

interface Context {
  get?: (key: string, optional: true) => unknown
}
interface Options {
  dshHome: string
  log: (message: string, fields?: Record<string, string>) => void
  assetDir?: string
}

export function startJycMotion(ctx: Context, deps: Options) {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const root = path.resolve(here, path.basename(here) === 'bundle' ? '../..' : '../../..')
  const service = createMotionRunner(deps.assetDir ?? path.join(root, 'assets', 'jyc-motion-t0147'), deps.dshHome)
  const probe: Record<string, string> = {}
  const releases: Array<() => unknown> = []
  let stopped = false
  let toolsRegistered = false
  let toolTimer: ReturnType<typeof setInterval> | undefined
  const table = buildJycMotionTools(service)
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
          try { deps.log('骨骼动画工具挂载异常', probe) } catch { /* best effort */ }
        }
      }, 500)
      ;(toolTimer as unknown as { unref?: () => void }).unref?.()
    } catch (e) {
      probe['pollThrew:tools'] = String(e).slice(0, 160)
    }
  }
  return {
    probe,
    stop() {
      if (stopped) return
      stopped = true
      if (toolTimer !== undefined) {
        clearInterval(toolTimer)
        toolTimer = undefined
      }
      try { service.stop() } catch { /* isolate */ }
      for (const release of releases.reverse()) {
        try { void Promise.resolve(release()).catch(() => undefined) } catch { /* host may have removed it */ }
      }
    },
  }
}
