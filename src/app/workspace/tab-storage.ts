import type { SessionUser } from '../../features/auth/api/auth-api'
import { allowedRoute } from '../router/route-access'

import type { RouteTab } from './tab-state'

/** 路由记录按账号、角色隔离；只保存位置，不保存业务草稿和敏感路由状态。 */
export const tabStorageKey = (user: SessionUser) => 'liteoms.route-tabs.v2:' + String(user.id)
/** 仅允许明确支持的查询参数恢复，拒绝任意存储内容作为导航目标。 */
export function safeSearch(path: string, search: unknown): string {
  if (typeof search !== 'string' || search.length > 4096) {
    return ''
  }
  const input = new URLSearchParams(search)
  const output = new URLSearchParams()
  const allowed: Record<string, string[]> = {
    '/dictionaries': ['type_id'],
    '/orders': [
      'warehouse_id',
      'work_view',
      'order_no',
      'detail_id',
      'created_from',
      'created_to',
      'lifecycle',
      'source_type',
      'store_id',
      'created_by',
      'customer_reference',
    ],
    '/imports': ['warehouse_id', 'attention', 'external_order_no', 'item_id', 'store_id', 'status'],
    '/inventory': ['warehouse_id', 'name', 'sku_code'],
  }
  for (const key of allowed[path] ?? []) {
    const value = input.get(key)
    if (!value) {
      continue
    }
    if (key === 'work_view' && !['first', 'continue', 'pending'].includes(value)) {
      continue
    }
    if (key === 'attention' && value !== 'true') {
      continue
    }
    if (
      (key.endsWith('_id') || key === 'created_by') &&
      (!/^[1-9][0-9]*$/.test(value) || !Number.isSafeInteger(Number(value)))
    ) {
      continue
    }
    if (key === 'lifecycle' && !['open', 'closed'].includes(value)) {
      continue
    }
    if (key === 'source_type' && !['manual', 'channel'].includes(value)) {
      continue
    }
    if (
      key === 'status' &&
      !['pending', 'processing', 'retry_wait', 'blocked', 'failed', 'succeeded'].includes(value)
    ) {
      continue
    }
    if (['created_from', 'created_to'].includes(key) && !Number.isFinite(Date.parse(value))) {
      continue
    }
    output.set(key, value)
  }
  output.sort()
  return output.size ? '?' + output.toString() : ''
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
