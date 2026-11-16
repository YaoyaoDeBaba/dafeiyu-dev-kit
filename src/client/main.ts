/**
 * dsh-dev-kit-dafeiyu —— 浏览器半边入口。
 *
 * ⚠️ `export const name` **必须等于包名**：`@deepseek-ai/dsh-client-modules` 按 loader entry 名
 * 索引这一半，名字对不上就**静默不挂载**（不报错、不崩，最难查）。本仓库的参照样本
 * `dsh-avatar-dafeiyu` 就在这条上栽过。
 *
 * ⚠️ 这里**不导出 `inject`**：这一半只要 `globalThis.__dafeiyuRooms`（宿主 client 挂出来的房间
 * 注册表），拿不到就静默放弃。声明一个自己并不需要的服务依赖，只会把激活条件交给别人。
 *
 * 这一半只干一件事：注册设置页的「序列帧」房间（见 `room.ts`）。
 * 工具页本身由宿主侧 `src/sprite/routes.ts` 提供在 `/plugins/dafeiyu-sprite/`。
 */
import { registerSpriteRoom } from './room.js'

export const name = 'dsh-dev-kit-dafeiyu'

interface ClientContext {
  get?<T>(name: string, optional?: true): T | undefined
}

function swallow(message: string, error: unknown): void {
  try {
    // eslint-disable-next-line no-console
    console.warn(`[dev-kit] ${message}`, error)
  } catch {
    /* 日志不许抛 */
  }
}

export function apply(_ctx: ClientContext): (() => void) | void {
  let room: { stop: () => void } | undefined
  // 宿主版本旧、没有房间注册表时 registerSpriteRoom() 静默返回 undefined —— 不算故障。
  void registerSpriteRoom(1500)
    .then((handle) => {
      room = handle
    })
    .catch((error: unknown) => swallow('序列帧房间注册失败（已忽略）', error))

  return () => {
    try {
      room?.stop()
    } catch {
      /* unregister 不许抛 */
    }
  }
}
