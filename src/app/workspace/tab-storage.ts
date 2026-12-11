import type { SessionUser } from '../../features/auth/api/auth-api'
import { allowedRoute } from '../router/route-access'

import type { RouteTab } from './tab-state'

/** 路由记录按账号、角色隔离；只保存位置，不保存业务草稿和敏感路由状态。 */
export const tabStorageKey = (user: SessionUser) =>
  'liteoms.route-tabs.v2:' + user.username + ':' + user.role
/** 仅允许明确支持的查询参数恢复，拒绝任意存储内容作为导航目标。 */
export function safeSearch(path: string, search: unknown): string {
  if (path !== '/dictionaries' || typeof search !== 'string' || search.length > 200) {
    return ''
  }
  const value = new URLSearchParams(search).get('type_id')
  if (!value || !/^[1-9][0-9]*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    return ''
  }
  return '?type_id=' + value
}
export function readTabRecords(user: SessionUser): { path: string; search: string }[] {
  const records = new Map<string, { path: string; search: string }>([
    ['/', { path: '/', search: '' }],
  ])
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(tabStorageKey(user)) ?? 'null')
    if (
      !value ||
      typeof value !== 'object' ||
      !('version' in value) ||
      value.version !== 2 ||
      !('paths' in value) ||
      !Array.isArray(value.paths)
    ) {
      return [...records.values()]
    }
    const searches =
      'searches' in value && value.searches && typeof value.searches === 'object'
        ? (value.searches as Record<string, unknown>)
        : {}
    for (const path of value.paths.slice(0, 100)) {
      if (typeof path !== 'string') {
        continue
      }
      const route = allowedRoute(path, user)
      if (route) {
        records.set(route.path, {
          path: route.path,
          search: safeSearch(route.path, searches[route.path]),
        })
      }
    }
  } catch {
    /* 损坏或不可读时恢复固定工作台。 */
  }
  return [...records.values()]
}
export function readTabPaths(user: SessionUser) {
  return readTabRecords(user).map((record) => record.path)
}
/** 保存允许的路由和查询，工作区刷新后按需挂载，不预加载所有业务页。 */
export function saveTabPaths(user: SessionUser, paths: string[], tabs: readonly RouteTab[] = []) {
  const allowed = [...new Set(['/', ...paths.filter((path) => !!allowedRoute(path, user))])]
  const searches = Object.fromEntries(
    tabs.map((tab) => [tab.path, safeSearch(tab.path, tab.location.search)]),
  )
  try {
    sessionStorage.setItem(
      tabStorageKey(user),
      JSON.stringify({ version: 2, paths: allowed, searches }),
    )
  } catch {
    /* 不阻断内存导航。 */
  }
}
/** 清当前角色的页签，不删除待确认业务请求。 */
export function clearTabPaths(user: SessionUser) {
  try {
    sessionStorage.removeItem(tabStorageKey(user))
  } catch {
    /* 存储不可用。 */
  }
}
