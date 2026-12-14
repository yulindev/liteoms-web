import type { SessionUser } from '../../features/auth/api/auth-api'
import { ROUTES } from './route-metadata'
import type { AccessKey } from './route-metadata'
import { authorizedRoutes } from '../navigation/authorized-navigation'
/** 页面授权来自服务端快照，未知组件不能注册。 */
export function canAccess(access: AccessKey, user: SessionUser) {
  return user.access.route_ids.includes(access)
}
/** 规范化末尾斜杠，保持业务查询参数独立。 */
export function normalizePath(path: string) {
  return path.replace(/\/+$/, '') || '/'
}
/** 从服务端授权树解析动态模块归属，页面路径始终来自本地注册表。 */
export function allowedRoute(path: string, user: SessionUser) {
  const entry = authorizedRoutes(user).find((item) => item.route.path === normalizePath(path))
  return entry ? { ...entry.route, moduleId: String(entry.module.id) } : undefined
}
/** 已知但未授权的路径由路由组件显示 403，其余路径显示 404。 */
export const registeredRoutes = ROUTES
