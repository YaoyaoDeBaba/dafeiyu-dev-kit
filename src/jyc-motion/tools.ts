import { fields, limits, type Invocation, type Operation, type Params, type Runner } from './types.js'

// Agent-only channel: no room, page, prompt section or global skill install.
export function buildJycMotionTools(service: Runner) {
  const tool = (op: Operation, description: string, required: string[] = []) => ({
    name: 'jyc_motion_' + op,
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
    tool('guide', '按需读 jyc-motion 技能与参考。日常生产默认走原视频抠图、补图与骨骼流程，见 skill、production 和 film。明确要求低成本兜底或模板试装时使用 topic=take。'),
    tool('run', '运行 jyc-motion 骨骼动画 CLI。日常使用 sample/build/verify/viewer，龙铠视频用 film。take 仅供明确要求的低成本兜底、动作表与试装。args 按 guide 传。不带 project 时自动在 DSH_HOME 下准备按版本隔离的可写工作副本。', ['command']),
  ]
}
