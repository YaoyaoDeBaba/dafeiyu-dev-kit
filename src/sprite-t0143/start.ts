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
  try {
    const tools = ctx.get?.('tools', true) as { register?: (definition: Record<string, unknown>) => unknown } | undefined
    if (typeof tools?.register === 'function') {
      const failed: string[] = []
      const table = buildT0143Tools(service)
      for (const tool of table) {
        try {
          const release = tools.register(tool)
          if (typeof release === 'function') releases.push(release as () => unknown)
        } catch (e) {
          failed.push(tool.name + ' ' + String(e).slice(0, 100))
        }
      }
      probe.tools = failed.length ? 'failed: ' + failed.join(', ') : 'registered(' + table.length + ')'
    } else probe.tools = 'no-tools'
  } catch (e) {
    probe.tools = 'threw: ' + String(e).slice(0, 140)
  }
  if (!probe.tools.startsWith('registered')) {
    try { deps.log('自动序列帧工具挂载异常', probe) } catch { /* best effort */ }
  }
  return { probe, stop() {
    if (stopped) return
    stopped = true
    try { service.stop() } catch { /* isolate worker failures */ }
    for (const release of releases.reverse()) {
      try { void Promise.resolve(release()).catch(() => undefined) } catch { /* host may have removed it */ }
    }
  } }
}
