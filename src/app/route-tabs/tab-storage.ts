import type { SessionUser } from '../../features/auth/api/auth-api'
import { allowedRoute } from '../route-catalog'

/** 仅按账号保存本浏览器标签页的菜单记录，不存业务数据或密码。 */
export const tabStorageKey = (username: string) => `liteoms.route-tabs.v1:${username}`

/** 过滤损坏、重复、未知及越权记录，工作台固定排在首位。 */
export function readTabPaths(user: SessionUser): string[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(tabStorageKey(user.username)) ?? 'null')
    if (typeof value !== 'object' || value === null || !('version' in value) || value.version !== 1 || !('paths' in value) || !Array.isArray(value.paths)) return ['/']
    // 标题和权限重新取自代码目录，不能信任浏览器存储中的历史内容。
    const paths = new Set<string>(['/'])
    for (const path of value.paths) {
      if (typeof path !== 'string') continue
      const route = allowedRoute(path, user)
      if (route) paths.add(route.path)
    }
    return [...paths]
  } catch { return ['/'] }
}
/** 存储不可用时只降级菜单恢复能力，不影响内存中的路由导航。 */
export function saveTabPaths(username: string, paths: string[]) {
  try { sessionStorage.setItem(tabStorageKey(username), JSON.stringify({ version: 1, paths })) }
  catch { /* 浏览器可能禁用存储或空间已满。 */ }
}
/** 主动退出仅清当前账号页签，不删除业务未知结果的原请求。 */
export function clearTabPaths(username: string) {
  try { sessionStorage.removeItem(tabStorageKey(username)) }
  catch { /* 浏览器存储不可用。 */ }
}
