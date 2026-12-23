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
    tool('guide', '按需读骨骼动画 jyc-motion 技能与参考（agent 通道）：topic=skill(默认)|commands|production|measurement|viewer|cases|idle|wardrobe|film|film-player|film-strands|film-contacts。'),
    tool('run', '运行 jyc-motion 骨骼动画 CLI（agent 通道，无人类界面）。command 取 help/doctor/check/sample/build/verify/viewer/skin/film 等；args 按 guide 参考传。不带 project 时自动在 DSH_HOME 下准备按版本隔离的可写工作副本。', ['command']),
  ]
}
