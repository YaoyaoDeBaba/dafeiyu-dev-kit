export const TOPICS = ['skill', 'commands', 'production', 'measurement', 'viewer', 'cases', 'idle', 'wardrobe', 'film', 'film-player', 'film-strands', 'film-contacts', 'take'] as const
export type Topic = (typeof TOPICS)[number]

export const COMMANDS = [
  'help', 'doctor', 'inventory', 'baseline', 'manifest', 'check', 'survey', 'sample', 'preflight',
  'build', 'export', 'measure', 'inspect', 'regions', 'review', 'viewer', 'viewer-check',
  'optimize', 'restore', 'replay', 'bench', 'verify', 'deliver', 'audit', 'skin', 'film', 'take',
] as const
export type Command = (typeof COMMANDS)[number]

export type Params = Record<string, unknown>
export type Operation = 'guide' | 'run'
export type Invocation = { signal?: AbortSignal }
export type Runner = {
  execute(op: Operation, args: Params, exec?: Invocation): Promise<string>
  stop(): void
}

export const TOPIC_FILES: Record<Topic, string> = {
  skill: 'SKILL.md',
  commands: 'references/commands.md',
  production: 'references/production.md',
  measurement: 'references/measurement.md',
  viewer: 'references/viewer.md',
  cases: 'references/cases.md',
  idle: 'references/idle.md',
  wardrobe: 'references/wardrobe.md',
  take: 'references/take.md',
  film: 'references/film.md',
  'film-player': 'references/film-player.md',
  'film-strands': 'references/film-strands.md',
  'film-contacts': 'references/film-contacts.tsv',
}

export const fields = {
  guide: {
    topic: { type: 'string', enum: TOPICS, description: 'skill=总操作卡（默认）；其余为 jyc-motion/references 对应参考' },
  },
  run: {
    command: { type: 'string', enum: COMMANDS, description: 'motion.cjs 子命令，如 help / doctor / check / sample / build / verify / viewer / skin / film' },
    args: { type: 'array', items: { type: 'string' }, description: '按命令参考逐个传入的参数（不经过 shell）' },
    project: { type: 'string', description: 'JYC_PROJECT 工作根绝对路径；不传则用 DSH_HOME 下自动从插件资产准备的可写工作副本' },
    rawRoot: { type: 'string', description: '可选：JYC_RAW，角色原始资产根绝对路径' },
  },
}
export const limits = { guide: 15_000, run: 900_000 }
