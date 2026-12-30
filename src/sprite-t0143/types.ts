export const TASKS = ['run', 'analyze', 'batch', 'batchAnalyze', 'intent'] as const
export const MODES = ['attack', 'once', 'loop'] as const
export const CHECKS = ['check', 'deep', 'repeat'] as const
export const TOPICS = ['workflow', 'params'] as const
export type Params = Record<string, unknown>
export type Operation = 'guide' | 'doctor' | 'run' | 'verify'
export type Invocation = { signal?: AbortSignal }
export type Runner = {
  execute(op: Operation, args: Params, exec?: Invocation): Promise<string>
  stop(): void
}

export const fields = {
  guide: { topic: { type: 'string', enum: TOPICS } },
  doctor: {},
  run: {
    source: { type: 'string', description: '本地视频或任务 JSON 绝对路径。批量与局部抠图保护用 JSON，refine 写在文件内' },
    task: { type: 'string', enum: TASKS },
    mode: { type: 'string', enum: MODES },
    reference: { type: 'string', description: '标定用同角色站姿 meta 绝对路径' },
    height: { type: 'integer', minimum: 24, maximum: 2048, description: '目标站高 px' },
    cellHeight: { type: 'integer', minimum: 24, maximum: 2048 },
    end: { type: 'number', description: '截到第几秒，不含终点' },
    count: { type: 'integer', minimum: 6, multipleOf: 6 },
  },
  verify: {
    run: { type: 'string', description: '单条结果的 out 目录' },
    mode: { type: 'string', enum: CHECKS },
  },
}
export const limits = { guide: 15_000, doctor: 30_000, run: 900_000, verify: 900_000 }
