/**
 * sprite/loopback —— 工具页路由要用的环回判据与 CORS 应答。
 *
 * 来源：本体仓 `src/pill/routes.ts:198-305`（原样搬，判据一个字没改）。
 * 为什么不直接 import 本体：dev-kit 是**独立插件**，装到用户机器上没有 `dsh-remote-dafeiyu`
 * 的源码可依赖；把这条安全边界抄过来是唯一办法，所以它必须在这里**逐字保留**。
 *
 * 三条判据（缺一个就等于把工具页开放给任意网页）：
 *   1. `Host` 必须像环回（localhost / 127.0.0.1 / ::1）；
 *   2. `Origin` 缺席合法（同源 GET 常常不带），存在时必须像"这台宿主自己"——
 *      环回 http(s)，或白名单里的宿主自定义 scheme（`dsh-app:`），
 *      **不是**"非 http(s) 一律放过"（那会把 chrome-extension:// 也放进来）；
 *   3. CORS 只对通过第 2 条的 Origin 回声。
 */

import type { IncomingMessage, ServerResponse } from 'node:http'

/** 宿主自己的自定义 scheme——**白名单**，不是"非 http(s) 一律放过"。 */
const HOST_ORIGIN_SCHEMES = new Set(['dsh-app:'])

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

/** 去掉端口与 IPv6 方括号，只留主机名。 */
function hostnameOf(host: string): string {
  const trimmed = host.trim().toLowerCase()
  if (trimmed.startsWith('[')) {
    const end = trimmed.indexOf(']')
    if (end === -1) return trimmed
    const rest = trimmed.slice(end + 1)
    if (rest !== '' && !/^:\d+$/.test(rest)) return trimmed
    return trimmed.slice(0, end + 1)
  }
  const colon = trimmed.lastIndexOf(':')
  if (colon !== -1 && !trimmed.slice(0, colon).includes(':') && /^\d+$/.test(trimmed.slice(colon + 1))) {
    return trimmed.slice(0, colon)
  }
  return trimmed
}

export function hostIsLoopback(host: string | undefined): boolean {
  if (host === undefined || host.trim() === '') return false
  return LOOPBACK_HOSTS.has(hostnameOf(host))
}

/** Origin 存在时它必须像"这台宿主自己"：环回的 http(s)，或**白名单里**那个宿主自定义 scheme。 */
function originLooksLikeTheHostItself(origin: string): boolean {
  try {
    const url = new URL(origin)
    if (HOST_ORIGIN_SCHEMES.has(url.protocol)) return true
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
    return LOOPBACK_HOSTS.has(url.hostname)
  } catch {
    return false
  }
}

/** 只读路由用：Origin 缺席是合法的（同源 GET 常常不带，宿主转发时还会删掉）。 */
export function originIsLoopbackOrAbsent(origin: string | undefined): boolean {
  if (origin === undefined || origin.trim() === '') return true
  return originLooksLikeTheHostItself(origin)
}

/** 跨源应答：只对"像这台宿主自己"的 Origin 回声（判据与 `originIsLoopbackOrAbsent` 同一套）。 */
export function applyCors(request: IncomingMessage, response: ServerResponse): void {
  const origin = request?.headers?.origin
  if (origin === undefined || origin.trim() === '' || !originLooksLikeTheHostItself(origin)) return
  // 夹具里的 response 可能只有 `writeHead/end`：CORS 是增强项，缺能力就安静跳过。
  if (typeof response.setHeader !== 'function') return
  try {
    response.setHeader('Access-Control-Allow-Origin', origin)
    response.setHeader('Vary', 'Origin')
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, HEAD, OPTIONS')
    response.setHeader('Access-Control-Allow-Headers', 'content-type, x-drc-pair')
    response.setHeader('Access-Control-Max-Age', '600')
  } catch {
    /* CORS 头写不进去不影响业务应答 */
  }
}

/** 浏览器跨源预检：OPTIONS 直接 204 结束，别让预检失败变成 `Failed to fetch`。 */
export function preflight(request: IncomingMessage, response: ServerResponse): boolean {
  if (request.method !== 'OPTIONS') return false
  applyCors(request, response)
  response.writeHead(204, { 'Access-Control-Max-Age': '600', 'Content-Length': '0' })
  response.end()
  return true
}
