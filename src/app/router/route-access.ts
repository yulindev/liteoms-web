import type { SessionUser } from '../../features/auth/api/auth-api'

import { ROUTES } from './route-metadata'
import type { AccessKey } from './route-metadata'

/** 菜单与路由共用访问策略；API仍负责最终授权。 */
export function canAccess(access: AccessKey, user: SessionUser) {
  return access === 'authenticated' || user.role === 'admin'
}
export function normalizePath(path: string): string {
  if (path === '/') {
    return path
  }
  let end = path.length
  while (end > 0 && path[end - 1] === '/') {
    end--
  }
  return path.slice(0, end) || '/'
}
export function allowedRoute(path: string, user: SessionUser) {
  return ROUTES.find((route) => route.path === normalizePath(path) && canAccess(route.access, user))
}
