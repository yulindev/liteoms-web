import type { SessionUser } from '../../features/auth/api/auth-api'
import { authorizedRoutes } from './authorized-navigation'
import { allowedRoute } from '../router/route-access'
/** 模块和页面均来自授权树，固定配置不再参与导航。 */
export const moduleRoutes = (id: string, user: SessionUser) =>
  authorizedRoutes(user)
    .filter((item) => String(item.module.id) === id)
    .map((item) => item.route)
export const visibleModules = (user: SessionUser) =>
  user.access.navigation.filter((module) => moduleRoutes(String(module.id), user).length > 0)
/** 浏览器偏好按稳定账号 ID 隔离，授权变化不清除未知结果的业务请求。 */
export const navigationStorageKey = (user: SessionUser) => 'liteoms.navigation.v2:' + user.id
export const sidebarStorageKey = (user: SessionUser) => 'liteoms.sidebar.v2:' + user.id
/** 最近访问路径只允许当前模块的授权页面。 */
export function moduleDestination(id: string, user: SessionUser) {
  const routes = moduleRoutes(id, user)
  try {
    const data: unknown = JSON.parse(sessionStorage.getItem(navigationStorageKey(user)) ?? '{}')
    if (data && typeof data === 'object' && id in data) {
      const path = (data as Record<string, unknown>)[id]
      if (typeof path === 'string' && routes.some((route) => route.path === path)) {
        return path
      }
    }
  } catch {
    /* 存储失败继续使用模块首个页面。 */
  }
  return routes[0]?.path ?? '/'
}
/** 只记录已授权导航目标。 */
export function rememberRoute(path: string, user: SessionUser) {
  const route = allowedRoute(path, user)
  if (!route) {
    return
  }
  try {
    const remembered = Object.fromEntries(
      visibleModules(user).map((module) => [
        String(module.id),
        moduleDestination(String(module.id), user),
      ]),
    )
    remembered[route.moduleId] = route.path
    sessionStorage.setItem(navigationStorageKey(user), JSON.stringify(remembered))
  } catch {
    /* 内存导航继续工作。 */
  }
}
/** 退出时只清理展示偏好，不清理业务恢复记录。 */
export function clearNavigation(user: SessionUser) {
  try {
    sessionStorage.removeItem(navigationStorageKey(user))
    sessionStorage.removeItem(sidebarStorageKey(user))
  } catch {
    /* 存储不可用。 */
  }
}
