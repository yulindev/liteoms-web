import type { SessionUser } from '../../features/auth/api/auth-api'
import { ROUTES } from '../router/route-metadata'
import type { ModuleId } from '../router/route-metadata'
import { canAccess, allowedRoute } from '../router/route-access'

import { MODULES } from './navigation-config'

/** 空组、空模块由可访问路由派生，不为未开发的角色或菜单管理创建占位页。 */
export const moduleRoutes = (id: ModuleId, user: SessionUser) =>
  ROUTES.filter((route) => route.moduleId === id && canAccess(route.access, user))
export const visibleModules = (user: SessionUser) =>
  MODULES.filter((module) => moduleRoutes(module.id, user).length > 0)
export const navigationStorageKey = (user: SessionUser) =>
  'liteoms.navigation.v1:' + user.username + ':' + user.role
export const sidebarStorageKey = (user: SessionUser) =>
  'liteoms.sidebar.v1:' + user.username + ':' + user.role
/** 最近访问只接受当前模块内的白名单路径，存储不可用则使用默认入口。 */
export function moduleDestination(id: ModuleId, user: SessionUser): string {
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
    /* 不信任浏览器存储。 */
  }
  return (
    routes.find((route) => route.id === MODULES.find((module) => module.id === id)?.defaultRouteId)
      ?.path ??
    routes[0]?.path ??
    '/'
  )
}
export function rememberRoute(path: string, user: SessionUser) {
  const route = allowedRoute(path, user)
  if (!route) {
    return
  }
  try {
    const remembered = Object.fromEntries(
      MODULES.map((module) => [module.id, moduleDestination(module.id, user)]),
    )
    remembered[route.moduleId] = route.path
    sessionStorage.setItem(navigationStorageKey(user), JSON.stringify(remembered))
  } catch {
    /* 内存导航仍正常。 */
  }
}
export function clearNavigation(user: SessionUser) {
  try {
    sessionStorage.removeItem(navigationStorageKey(user))
    sessionStorage.removeItem(sidebarStorageKey(user))
  } catch {
    /* 不清空业务恢复请求。 */
  }
}
