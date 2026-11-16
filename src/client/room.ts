/**
 * client/room —— 向大肥鱼宿主「房间管理器」领一间房：设置页里的「序列帧」tab。
 *
 * 房间形状（`id: 'sprite'` / `label: '序列帧'` / `order: 60`）在 `src/room-spec.ts`，
 * 宿主侧测试直接读同一份常量 —— 两侧不许各写一个字面量。
 *
 * ## 为什么是 iframe 嵌工具页（而不是重画一套 UI）
 *
 * 工具页 `assets/sprite/sprite-tool.html` 是**约 320 KB 的独立单页**（自带样式与全部
 * 页内原语：`spriteScanPrimitives` / `setAnchor` / `buildSheetDataURL` …）。它同时是
 * **agent 侧的像素执行环境**——`sprite_*` 工具就是在一个无头 Edge 里打开这份 HTML、
 * 调这些函数干活。所以：
 *   1. 重画一套面板 = 两套 UI、两套口径，必然漂（这正是本体 `.57` 高级档参数静默失效的成因）；
 *   2. iframe 里跑的就是同一个 URL `/plugins/dafeiyu-sprite/`，用户看到的和 agent 用的是
 *      **同一份页面**，不存在"页面能点、工具不认"的错位；
 *   3. 页面本来就是全窗口布局，塞进设置页 tab 需要一个有界的视口，iframe 天然给到。
 *
 * iframe 被宿主的 CSP `frame-src` 挡住时（自定义 scheme 页面嵌 http 源），
 * 面板上还有"新窗口打开"的按钮兜底 —— 不靠猜，用户点一下就能用。
 *
 * 三条纪律（与本体、与 `dsh-avatar-dafeiyu` 一致）：
 *   1. 拿不到宿主注册表 = 宿主版本旧 → **静默放弃**，不 console.error；
 *   2. `mount` 返回的清理函数必须真的干净（摘节点、摘监听、计数器归零）；
 *   3. `mount` 里自己兜住错误，别抛给宿主（抛出去只会变成"这个模块起不来"）。
 */
import { SPRITE_PAGE_PATH, SPRITE_ROOM, waitForRooms } from '../room-spec.js'
import { resolveHostUrl } from './host-url.js'

const BTN =
  'padding:4px 12px;border-radius:6px;border:1px solid var(--dsw-alias-border-l2);' +
  'background:transparent;color:var(--dsw-alias-label-primary);font-size:13px;cursor:pointer;'

function el(tag: string, css: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  node.style.cssText = css
  if (text !== undefined) node.textContent = text
  return node
}

/** 一间房的完整生命周期：建 UI → 展示 → 清理。返回的 dispose 由宿主在切走/卸载时调用。 */
function mountRoom(container: HTMLElement): () => void {
  // 自证用的计数器：验收要求"切走 tab 后没有残留定时器/节点"，宿主侧可以直接读它。
  const scope = globalThis as unknown as {
    __dafeiyuSpriteRoomStats?: { mounted: number; disposed: number; iframes: number }
  }
  scope.__dafeiyuSpriteRoomStats = scope.__dafeiyuSpriteRoomStats ?? { mounted: 0, disposed: 0, iframes: 0 }
  const stats = scope.__dafeiyuSpriteRoomStats
  stats.mounted += 1

  const url = resolveHostUrl(SPRITE_PAGE_PATH)
  container.classList.add('dafeiyu-sprite-room')
  container.style.cssText = 'display:flex;flex-direction:column;gap:10px;height:100%;'

  const hint = el(
    'p',
    'margin:0;font-size:13px;line-height:1.6;color:var(--dsw-alias-label-secondary)',
    '序列帧精灵图工具：抽帧 → 实测键色 → 抠图 → 去水印/裁剪 → 拼图导出。下面是插件自带的工具页（与 agent 调用的是同一份页面）。',
  )
  const bar = el('div', 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;')
  const openBtn = el('button', BTN, '新窗口打开')
  const reloadBtn = el('button', BTN, '重新载入')
  const pathText = el('span', 'font-size:12px;color:var(--dsw-alias-label-tertiary)', SPRITE_PAGE_PATH)
  bar.append(openBtn, reloadBtn, pathText)

  const frame = document.createElement('iframe')
  frame.src = url
  frame.title = '序列帧工具页'
  frame.style.cssText =
    'flex:1 1 auto;min-height:320px;width:100%;border:1px solid var(--dsw-alias-border-l2);' +
    'border-radius:12px;background:var(--dsw-alias-bg-secondary);'
  stats.iframes += 1

  container.append(hint, bar, frame)

  let disposed = false

  const openInWindow = (): void => {
    try {
      ;(globalThis as { open?: (u: string, target?: string) => unknown }).open?.(url, '_blank')
    } catch {
      /* 弹窗被拦就靠 pathText 让用户手贴 */
    }
  }
  const reload = (): void => {
    if (disposed) return
    try {
      frame.src = `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`
    } catch {
      /* ignore */
    }
  }

  openBtn.addEventListener('click', openInWindow)
  reloadBtn.addEventListener('click', reload)

  return () => {
    disposed = true
    stats.disposed += 1
    stats.iframes = Math.max(0, stats.iframes - 1)
    try {
      openBtn.removeEventListener('click', openInWindow)
      reloadBtn.removeEventListener('click', reload)
    } catch {
      /* ignore */
    }
    // 先把 iframe 的 src 清掉再摘节点：部分 Electron 版本对"被移除但仍在跑的 iframe"会留下页面。
    try {
      frame.src = 'about:blank'
    } catch {
      /* ignore */
    }
    container.replaceChildren()
  }
}

/**
 * 注册「序列帧」房间。拿不到宿主注册表就静默返回 undefined（宿主版本旧，不算故障）。
 * 返回 `{ stop }`：把房间撤下来（插件卸载时用）。
 */
export async function registerSpriteRoom(ms = 1500): Promise<{ stop: () => void } | undefined> {
  const host = await waitForRooms(ms)
  if (host === undefined) return undefined
  try {
    const unregister = host.register({
      id: SPRITE_ROOM.id,
      label: SPRITE_ROOM.label,
      order: SPRITE_ROOM.order,
      mount: (container) => mountRoom(container),
    })
    return { stop: unregister }
  } catch {
    return undefined
  }
}
