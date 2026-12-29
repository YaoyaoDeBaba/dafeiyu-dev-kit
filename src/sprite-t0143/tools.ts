import { fields, limits, type Invocation, type Operation, type Params, type Runner } from './types.js'

// Only this small table is visible to the host. The guide body is not a prompt section.
export function buildT0143Tools(service: Runner) {
  const tool = (op: Operation, description: string, required: string[] = []) => ({
    name: 'sprite_t0143_' + op,
    description,
    parameters: { type: 'object', properties: fields[op], required, additionalProperties: false },
    output: {
      schema: { type: 'string' },
      render: (_args: unknown, value: unknown) => [{ type: 'text', text: String(value) }],
    },
    timeoutMs: limits[op],
    execute: (args: Params = {}, exec?: Invocation) => service.execute(op, args, exec),
  })
  return [
    tool('guide', '按需读序列帧流水线用法，params 查任务字段和排错。'),
    tool('doctor', '检查 Node、sharp、FFmpeg、ffprobe 和输出根目录。'),
    tool('run', '绿幕自动选帧、抠图、标定并出 24 fps 精灵图。日常默认 run，分析用 analyze。仅需辅助复核时用 task=intent 和任务 JSON。候选不自动删帧，详见 sprite_t0143_guide。', ['source']),
    tool('verify', '核验散帧与图集。默认 check，deep 重采样，repeat 另存复跑并比对。', ['run']),
  ]
}
