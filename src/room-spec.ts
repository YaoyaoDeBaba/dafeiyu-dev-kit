/**
 * room-spec —— 设置页「序列帧」房间的**唯一形状定义**（宿主侧与浏览器半边共用）。
 *
 * 为什么单独一份、放在 `src/` 而不是 `src/client/` 里：
 * 房间的 `id` / `label` / `order` 是**验收对象**（宿主按 `id` 索引、按 `label` 建 tab、
 * 按 `order` 排序），所以要能在 node 侧被测试直接读到。放进 `src/client/`（DOM 面）
 * 就只能在浏览器里验，判据会退化成"人眼看看"。
 *
 * 这个文件**不 import 任何东西**、模块求值期不碰 DOM —— 两侧都能安全加载。
 */

/** 房间的登记形状（与宿主 `register()` 的入参对齐）。 */
export interface RoomSpec {
  id: string
  label: string
  order: number
}

/**
 * 房间：`id: 'sprite'`、`label: '序列帧'`、`order: 60`。
 *
 * `order` 60 的含义：跟在大肥鱼本体那几栏（形象 10 / 识图 / 派活 …）后面，
 * 不去争前排——序列帧是"偶尔用一次"的工具，不该把常用栏挤下去。
 */
export const SPRITE_ROOM: RoomSpec = { id: 'sprite', label: '序列帧', order: 60 }

/** 工具页在宿主上的路径。**保持不变**：用户的收藏、文档、既有 e2e 都指着它。 */
export const SPRITE_PAGE_PATH = '/plugins/dafeiyu-sprite/'

interface RoomHost {
  register(room: {
    id: string
    label: string
    order?: number
    mount: (container: HTMLElement) => (() => void) | void
    onShow?: () => void
    onHide?: () => void
  }): () => void
}

interface RoomsScope {
  __dafeiyuRooms?: RoomHost
  addEventListener?: (type: string, listener: () => void) => void
  removeEventListener?: (type: string, listener: () => void) => void
}

/**
 * 等宿主把房间注册表挂出来（本体的 client 可能比我们晚加载）。
 * 拿不到就**静默**返回 undefined —— 宿主版本旧不算故障，不许 `console.error`。
 */
export function waitForRooms(ms = 1500): Promise<RoomHost | undefined> {
  const scope = globalThis as unknown as RoomsScope
  if (scope.__dafeiyuRooms) return Promise.resolve(scope.__dafeiyuRooms)
  return new Promise((resolve) => {
    let settled = false
    const finish = (): void => {
      if (settled) return
      settled = true
      try {
        scope.removeEventListener?.('dafeiyu:rooms-ready', finish)
      } catch {
        /* ignore */
      }
      resolve(scope.__dafeiyuRooms)
    }
    try {
      if (typeof scope.addEventListener !== 'function') {
        // node 侧（测试）没有 addEventListener：别抛，直接按"没有注册表"处理。
        resolve(undefined)
        return
      }
      scope.addEventListener('dafeiyu:rooms-ready', finish)
    } catch {
      resolve(undefined)
      return
    }
    setTimeout(finish, ms)
  })
}
