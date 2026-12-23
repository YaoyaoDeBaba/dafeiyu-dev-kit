import { execFile, type ChildProcess } from 'node:child_process'
import { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { killProcessTree } from '../sprite/orphans.js'
import { COMMANDS, TOPIC_FILES, TOPICS, fields, limits, type Command, type Invocation, type Operation, type Params, type Runner, type Topic } from './types.js'

function one<T extends string>(list: readonly T[], key: unknown, fallback: T): T {
  if (key === undefined) return fallback
  if (typeof key === 'string' && list.includes(key as T)) return key as T
  throw new Error('可用值为 ' + list.join(' / '))
}
function inputFile(key: string, value: unknown): string {
  if (typeof value !== 'string' || !path.isAbsolute(value) || value.includes('\0') ||
    (process.platform === 'win32' && !/^[A-Za-z]:[\\/]/.test(value))) {
    throw new Error(key + ' 需要本地绝对路径')
  }
  return path.normalize(value)
}
function nodePath(): string {
  for (const key of ['DSH_JYC_NODE', 'DSH_SPRITE_NODE']) {
    const v = process.env[key]?.trim()
    if (v) return inputFile(key, v)
  }
  const [major = 0] = process.versions.node.split('.').map(Number)
  if (/^node(?:\.exe)?$/i.test(path.basename(process.execPath)) && !process.versions.electron && major >= 24) {
    return process.execPath
  }
  const candidates = [
    path.join(process.env.USERPROFILE || '', '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'node', 'bin', 'node.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'nodejs', 'node.exe'),
  ]
  for (const c of candidates) {
    try { if (c !== '' && existsSync(c)) return c } catch { /* try next */ }
  }
  return 'node'
}
const SKIP_TOP = new Set(['work', 'deliveries', 'releases'])
const SKIP_ANY = new Set(['__pycache__', '.git', 'node_modules'])
function seed(src: string, dst: string, top = false): void {
  mkdirSync(dst, { recursive: true })
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    if (entry.isDirectory() && (SKIP_ANY.has(entry.name) || (top && SKIP_TOP.has(entry.name)))) continue
    const s = path.join(src, entry.name)
    const d = path.join(dst, entry.name)
    if (entry.isDirectory()) seed(s, d, false)
    else if (entry.isFile()) {
      if (existsSync(d)) continue
      try { linkSync(s, d) } catch { copyFileSync(s, d) }
    }
  }
}
function ensureProject(assetRoot: string, dshHome: string): string {
  let tag = 'a3'
  try {
    const manifest = JSON.parse(readFileSync(path.join(assetRoot, 'manifest.json'), 'utf8')) as { version?: string }
    tag = String(manifest.version ?? 'a3').replace(/[^A-Za-z0-9._-]+/g, '_')
  } catch { /* fallback tag */ }
  const dest = path.join(path.resolve(dshHome), 'storages', 'dsh-dev-kit-dafeiyu', 'jyc-motion', 'project-' + tag)
  const ready = existsSync(path.join(dest, 'manifest.json')) &&
    existsSync(path.join(dest, 'examples')) &&
    existsSync(path.join(dest, 'projects')) &&
    existsSync(path.join(dest, 'checks')) &&
    existsSync(path.join(dest, 'jyc-motion'))
  if (!ready) seed(assetRoot, dest, true)
  return dest
}

export function createMotionRunner(assetRoot: string, dshHome: string): Runner {
  let stopped = false
  let cancel: (() => void) | undefined
  const cli = path.join(assetRoot, 'jyc-motion', 'scripts', 'motion.cjs')
  return {
    async execute(op: Operation, args: Params = {}, exec?: Invocation): Promise<string> {
      if (stopped) throw new Error('插件已停止')
      if (exec?.signal?.aborted) throw new Error('任务已取消')
      const extra = Object.keys(args).filter((k) => !Object.hasOwn(fields[op], k))
      if (extra.length) throw new Error('未知参数 ' + extra.join(', '))
      if (op === 'guide') {
        const topic = one<Topic>(TOPICS, args.topic, 'skill')
        return readFileSync(path.join(assetRoot, 'jyc-motion', TOPIC_FILES[topic]), 'utf8')
      }
      if (typeof args.command !== 'string' || !COMMANDS.includes(args.command as Command)) {
        throw new Error('command 必须是 ' + COMMANDS.join(' / '))
      }
      const command = args.command as Command
      const rawArgs = args.args === undefined ? [] : args.args
      if (!Array.isArray(rawArgs) || rawArgs.some((x) => typeof x !== 'string' || x.includes('\0'))) {
        throw new Error('args 必须是字符串数组')
      }
      let project: string
      if (args.project !== undefined) {
        project = inputFile('project', args.project)
        if (!existsSync(project) || !statSync(project).isDirectory()) throw new Error('project 目录不存在: ' + project)
      } else {
        project = ensureProject(assetRoot, dshHome)
      }
      if (!existsSync(cli)) throw new Error('缺少骨骼动画入口: ' + cli)
      if (cancel) throw new Error('已有骨骼动画任务运行中，请稍后重试。')
      const env: NodeJS.ProcessEnv = {
        ...process.env,
        JYC_PROJECT: project,
        PYTHONDONTWRITEBYTECODE: '1',
        PYTHONUTF8: '1',
      }
      if (args.rawRoot !== undefined) env.JYC_RAW = inputFile('rawRoot', args.rawRoot)
      const node = nodePath()
      return new Promise<string>((resolve, reject) => {
        let interrupted = ''
        let child: ChildProcess
        const stop = (why: string): void => {
          if (interrupted) return
          interrupted = why
          if (child?.pid && child.exitCode === null && !child.signalCode) killProcessTree(child.pid)
        }
        const abort = (): void => stop('任务已取消')
        const signal = exec?.signal
        const timer = setTimeout(() => stop('骨骼动画任务超时，已保留输出目录'), limits.run - 1500)
        child = execFile(node, [cli, command, ...rawArgs], {
          cwd: project,
          env,
          encoding: 'utf8',
          windowsHide: true,
          shell: false,
          maxBuffer: 64 * 1024 * 1024,
        }, (error, stdout, stderr) => {
          clearTimeout(timer)
          signal?.removeEventListener('abort', abort)
          cancel = undefined
          if (interrupted) return reject(new Error(interrupted))
          if (error) {
            const out = String(stdout ?? '').trim()
            const errOut = String(stderr ?? '').trim()
            const msg = [errOut, out].filter(Boolean).join('\n') || String((error as Error).message)
            return reject(new Error('骨骼动画命令失败 (' + String((error as NodeJS.ErrnoException).code ?? 'exit') + ')：' + msg.slice(-1800)))
          }
          const trim = (s: string, n: number): string => s.length > n ? s.slice(0, n) + '…[截断，共 ' + s.length + ' 字符]' : s
          resolve(JSON.stringify({
            ok: true,
            command,
            args: rawArgs,
            projectRoot: project,
            stdout: trim(String(stdout ?? ''), 12000),
            stderr: trim(String(stderr ?? ''), 4000),
          }))
        })
        cancel = () => stop('插件已停止')
        signal?.addEventListener('abort', abort, { once: true })
      })
    },
    stop(): void {
      if (stopped) return
      stopped = true
      cancel?.()
    },
  }
}
