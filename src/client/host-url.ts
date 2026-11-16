/**
 * host-url —— 插件路由的**绝对地址**解析（从 `dsh-avatar-dafeiyu` 同款搬过来）。
 *
 * ## 为什么不能只用相对路径
 *
 * 桌面版的页面挂在**自定义 scheme** `dsh-app://` 上（Electron `--standard-schemes=dsh-app`），
 * 而插件路由仍在宿主自己的 HTTP 监听上（`http://127.0.0.1:<port>/plugins/...`）。
 * 在 `dsh-app://` 页面里 `fetch('/plugins/...')` 会解析成 `dsh-app://plugins/...`，
 * 那个 scheme 只服务静态外壳 ⇒ 请求根本没出去（status 0）。web 形态同源，相对路径本来就能用。
 *
 * ## 宿主给的出口
 *
 * 桌面静态页会注入 `window.__DSH_TRANSPORT__ = { ownsHost: true, streamBaseUrl: <宿主 HTTP origin> }`，
 * 官方前端自己的写法就是 `__DSH_TRANSPORT__?.streamBaseUrl ?? document.baseURI`。
 * 这里照抄那个口径，**任何一步取不到都退回相对路径**（不乱抛）。
 */

export function resolveHostUrl(path: string): string {
  try {
    const transport = (globalThis as { __DSH_TRANSPORT__?: { streamBaseUrl?: unknown } }).__DSH_TRANSPORT__
    const claimed = transport && typeof transport.streamBaseUrl === 'string' ? transport.streamBaseUrl.trim() : ''
    const base =
      claimed !== ''
        ? claimed
        : typeof document !== 'undefined' && typeof document.baseURI === 'string'
          ? document.baseURI
          : ''
    if (base === '') return path
    /**
     * 只取 origin 再拼路径 —— **刻意不用 `new URL()`**：测试的 vm 沙箱不给 `URL`，
     * 而这一半的判据必须在那个沙箱里跑。路由都是绝对路径，"origin + 路径"与
     * `new URL(path, base)` 等价。
     */
    const origin = /^[A-Za-z][A-Za-z\d+.-]*:\/\/[^/]*/.exec(base)?.[0] ?? ''
    return origin === '' ? path : origin + path
  } catch {
    return path
  }
}
