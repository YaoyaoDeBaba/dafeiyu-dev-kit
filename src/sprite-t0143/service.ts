import { execFile, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { killProcessTree } from '../sprite/orphans.js'
import { CHECKS, MODES, TASKS, TOPICS, fields, limits, type Operation, type Params, type Runner } from './types.js'

function one<T extends string>(list: readonly T[], key: unknown, fallback: T): T {
  if (key === undefined) return fallback
  if (typeof key === 'string' && list.includes(key as T)) return key as T
  throw new Error('可用值为 ' + list.join(' / '))
}
function inputFile(key: string, value: unknown): string {
  if (typeof value !== 'string' || !path.isAbsolute(value) || value.includes('\0') ||
    (process.platform === 'win32' && !/^[A-Za-z]:[\\/]/.test(value))) {
    throw new Error(key + ' 需要本地文件绝对路径')
  }
  return path.normalize(value)
}

export function command(op: Exclude<Operation, 'guide'>, args: Params): string[] {
  if (op === 'doctor') return ['doctor']
  const out = '--out=run-' + randomUUID()
  if (op === 'verify') {
    const mode = one(CHECKS, args.mode, 'check')
    const input = '--run=' + inputFile('run', args.run)
    if (mode === 'repeat') return ['repeat', input, out]
    return ['verify', input, ...(mode === 'deep' ? ['--deep'] : [])]
  }
  const source = inputFile('source', args.source)
  const task = one(TASKS, args.task, 'run')
  const spec = /\.json$/i.test(source)
  if (task === 'intent') {
    if (!spec || Object.keys(args).some(k => !['source', 'task'].includes(k))) {
      throw new Error('动作复核只收 source 和 task，请把 input 和预期命中写入 JSON')
    }
    return ['intent', '--job=' + source, out]
  }
  if (task === 'batch' || task === 'batchAnalyze') {
    if (!spec || Object.keys(args).some(k => !['source', 'task'].includes(k))) {
      throw new Error('批量任务只收 source 和 task，所有参数请写入批量 JSON')
    }
    return ['batch', '--job=' + source, out, ...(task === 'batchAnalyze' ? ['--analysis'] : [])]
  }
  const result = [task, (spec ? '--job=' : '--input=') + source, out]
  if (args.reference !== undefined) {
    if (spec) throw new Error('JSON 任务请在文件中指定 reference，以免覆盖站姿帧号或手工标定')
    result.push('--reference=' + inputFile('reference', args.reference))
  }
  if (args.mode !== undefined) result.push('--mode=' + one(MODES, args.mode, 'attack'))
  for (const k of ['end', 'height', 'count', 'cellHeight']) {
    const n = args[k]
    if (n === undefined) continue
    if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0 ||
      (k !== 'end' && !Number.isInteger(n)) || (k === 'count' && n % 6 !== 0) ||
      ((k === 'height' || k === 'cellHeight') && (n < 24 || n > 2048))) throw new Error('无效参数 ' + k)
    result.push('--' + (k === 'cellHeight' ? 'cell-height' : k) + '=' + n)
  }
  return result
}

// A desktop host can be an embedded runtime. Never relaunch the GUI as Node.
function nodePath(): string {
  const custom = process.env.DSH_SPRITE_NODE?.trim()
  if (custom) return inputFile('DSH_SPRITE_NODE', custom)
  const [major = 0, minor = 0] = process.versions.node.split('.').map(Number)
  if (/^node(?:\.exe)?$/i.test(path.basename(process.execPath)) && !process.versions.electron &&
    (major > 22 || major === 22 && minor >= 14)) return process.execPath
  if (process.platform === 'win32') {
    const candidate = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'nodejs', 'node.exe')
    if (existsSync(candidate)) return candidate
  }
  return 'node'
}
function compact(row: Params) {
  if (typeof row.out === 'string' && typeof row.sheet === 'string' && typeof row.meta === 'string') {
    return { ...row, sheet: path.join(row.out, row.sheet), meta: path.join(row.out, row.meta) }
  }
  if (Array.isArray(row.selection) && row.selection.length > 64) {
    const { selection, ...summary } = row
    return { ...summary, selectionFile: path.join(String(row.out), 'plan.json') }
  }
  return row
}
function present(row: Params): string {
  if (!Array.isArray(row.results)) return JSON.stringify(compact(row))
  const results = row.results.slice(0, 8).map(compact)
  return JSON.stringify({ ...row, results, omitted: row.results.length - results.length,
    summary: path.join(String(row.out), 'batch.json') })
}
function err(code: unknown, stdout: string, stderr: string, fallback: string): Error {
  let message = stderr || fallback
  try {
    const r = JSON.parse(stdout || stderr) as Params
    if (Array.isArray(r.results)) return new Error('批量存在失败项 ' + present(r))
    if (r.comparison) return new Error('复跑不一致 ' + JSON.stringify(r))
    message = [r.code, r.message, r.out].filter(Boolean).join(' ')
  } catch { /* module resolution and native library failures can precede the CLI */ }
  const hint = /sharp|@img\//i.test(message) ? '，核对 sharp 及当前平台的可选依赖' :
    /ENOENT|not found/i.test(message) ? '，核对 Node、FFmpeg、ffprobe 及输入文件' : ''
  return new Error('序列帧任务失败 (' + code + ')' + hint + ' ' + message.slice(0, 850))
}

export function createRunner(assetDir: string, dshHome: string): Runner {
  let stopped = false
  let cancel: (() => void) | undefined
  return {
    async execute(op, args, exec) {
      if (stopped) throw new Error('插件已停止')
      if (exec?.signal?.aborted) throw new Error('任务已取消')
      const extra = Object.keys(args).filter(k => !Object.hasOwn(fields[op], k))
      if (extra.length) throw new Error('未知参数 ' + extra.join(', '))
      if (op === 'guide') {
        const topic = one(TOPICS, args.topic, 'workflow')
        const file = topic === 'params' ? 'README.md' : 'SKILL.md'
        return readFile(path.join(assetDir, file), 'utf8')
      }
      if (cancel) throw new Error('已有序列帧任务运行中，请稍后重试。多条素材可合并为 batch')
      const argv = command(op, args)
      const env: NodeJS.ProcessEnv = { ...process.env, DSH_HOME: path.resolve(dshHome) }
      const bin = process.env.DSH_SPRITE_FFMPEG_DIR?.trim()
      if (bin) {
        const key = Object.keys(env).find(k => k.toUpperCase() === 'PATH') ?? 'PATH'
        env[key] = inputFile('DSH_SPRITE_FFMPEG_DIR', bin) + path.delimiter + (env[key] || '')
      }
      const node = nodePath()
      return new Promise<string>((resolve, reject) => {
        let interrupted = ''
        let child: ChildProcess
        const stop = (why: string) => {
          if (interrupted) return
          interrupted = why
          // Only the CLI child owns a decoder. Never terminate the DSH host.
          if (child.pid && child.exitCode === null && !child.signalCode) killProcessTree(child.pid)
        }
        const abort = () => stop('任务已取消')
        const signal = exec?.signal
        child = execFile(node, [path.join(assetDir, 'cli.mjs'), ...argv],
          { cwd: assetDir, env, encoding: 'utf8', windowsHide: true, shell: false, maxBuffer: 8 * 1024 * 1024 },
          (error, stdout, stderr) => {
            clearTimeout(timer)
            signal?.removeEventListener('abort', abort)
            cancel = undefined
            if (interrupted) return reject(new Error(interrupted))
            if (error) return reject(err(error.code ?? error.signal, stdout, stderr, error.message))
            try { resolve(present(JSON.parse(stdout))) }
            catch { reject(new Error('序列帧命令未返回合法 JSON')) }
          })
        cancel = () => stop('插件已停止')
        const timer = setTimeout(() => stop('序列帧任务超时，已保留输出目录'), limits[op] - 1500)
        signal?.addEventListener('abort', abort, { once: true })
      })
    },
    stop() {
      if (stopped) return
      stopped = true
      cancel?.()
    },
  }
}
