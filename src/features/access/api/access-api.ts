import { requestJson, HttpError } from '../../../shared/api/http-client'
import { record, id, parsePage } from '../../../shared/api/validation'
import type { NavigationNode } from '../../../shared/access/access'

/** 角色基本资料与管理版本，编码创建后不可修改。 */
export interface Role {
  id: number
  code: string
  name: string
  description: string
  status: 'active' | 'inactive'
  version: number
}
/** 用户多角色关系独立维护，超级管理员不经管理接口修改。 */
export interface ManagedUser {
  id: number
  username: string
  display_name: string
  is_super_admin: boolean
  status: 'active' | 'disabled'
  version: number
  roles: { id: number; code: string; name: string }[]
}
/** 权限目录由服务端代码维护，范围附着到具体能力。 */
export interface Permission {
  code: string
  name: string
  route_id: string
  scoped: boolean
}
/** 授权树父节点映射导航层级，只有能力叶子会写入角色授权集合。 */
export interface PermissionNode {
  key: string
  name_zh: string
  name_en: string
  permission: string
  scoped: boolean
  children: PermissionNode[]
}
/** 递归校验授权树，拒绝过深或缺少必要字段的响应。 */
function isPermissionNode(value: unknown, depth = 0): value is PermissionNode {
  return (
    depth < 64 &&
    record(value) &&
    typeof value.key === 'string' &&
    typeof value.name_zh === 'string' &&
    typeof value.name_en === 'string' &&
    typeof value.permission === 'string' &&
    typeof value.scoped === 'boolean' &&
    Array.isArray(value.children) &&
    value.children.every((child) => isPermissionNode(child, depth + 1))
  )
}
export interface Grant {
  code: string
  scope: '' | 'own' | 'all'
}
/** 查询条件与分页由业务页面持有。 */
export interface AccessQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: string
}
/** 受限资源写请求，幂等标识在交互确认时创建。 */
export interface AccessWrite {
  path: string
  method: 'POST' | 'PUT' | 'DELETE'
  body: Record<string, unknown> & { request_id: string }
  secretRequired?: boolean
}
/** 校验公共管理实体版本，业务字段仍由不同读取函数验证。 */
function versioned(
  value: unknown,
): value is Record<string, unknown> & { id: number; version: number } {
  return record(value) && id(value.id) && id(value.version)
}
/** 把已提交筛选映射为公共分页协议。 */
function params(query: AccessQuery) {
  const params = new URLSearchParams({
    page: String(query.page),
    page_size: String(query.pageSize),
  })
  if (query.keyword?.trim()) {
    params.set('keyword', query.keyword.trim())
  }
  if (query.status) {
    params.set('status', query.status)
  }
  return params
}
/** 查询角色列表，选择器同样逐页读取，避免静默截断。 */
export async function listRoles(query: AccessQuery, signal?: AbortSignal) {
  return parsePage(
    await requestJson('/roles', { query: params(query), signal, requiresSession: true }),
    (v): v is Role =>
      versioned(v) &&
      typeof v.code === 'string' &&
      typeof v.name === 'string' &&
      typeof v.description === 'string' &&
      (v.status === 'active' || v.status === 'inactive'),
  )
}
/** 查询用户或指定角色的成员列表。 */
export async function listUsers(query: AccessQuery, signal?: AbortSignal, roleId?: number) {
  return parsePage(
    await requestJson(roleId ? `/roles/${roleId}/users` : '/users', {
      query: params(query),
      signal,
      requiresSession: true,
    }),
    (v): v is ManagedUser =>
      versioned(v) &&
      typeof v.username === 'string' &&
      typeof v.display_name === 'string' &&
      typeof v.is_super_admin === 'boolean' &&
      (v.status === 'active' || v.status === 'disabled') &&
      Array.isArray(v.roles) &&
      v.roles.every(
        (r) => record(r) && id(r.id) && typeof r.code === 'string' && typeof r.name === 'string',
      ),
  )
}
/** 查询完整菜单管理表示，前端不从可见导航反推管理数据。 */
export async function listMenus(signal?: AbortSignal) {
  const value = await requestJson('/menus/tree', { signal, requiresSession: true })
  if (
    !record(value) ||
    !Array.isArray(value.items) ||
    !value.items.every(
      (v) =>
        versioned(v) &&
        typeof v.code === 'string' &&
        typeof v.name_zh === 'string' &&
        typeof v.name_en === 'string' &&
        typeof v.type === 'string' &&
        typeof v.route_id === 'string' &&
        typeof v.icon_key === 'string' &&
        typeof v.protected === 'boolean' &&
        (v.parent_id === null || id(v.parent_id)) &&
        typeof v.sort === 'number' &&
        (v.status === 'active' || v.status === 'inactive'),
    )
  ) {
    throw new HttpError('invalid-response')
  }
  return value.items as NavigationNode[]
}
/** 读取代码定义的能力树叶子，UI 可按页面组合树节点。 */
export async function permissionCatalog(signal?: AbortSignal) {
  const value = await requestJson('/permissions/tree', { signal, requiresSession: true })
  if (
    !record(value) ||
    !Array.isArray(value.items) ||
    !value.items.every(
      (v) =>
        record(v) &&
        typeof v.code === 'string' &&
        typeof v.name === 'string' &&
        typeof v.route_id === 'string' &&
        typeof v.scoped === 'boolean',
    )
  ) {
    throw new HttpError('invalid-response')
  }
  if (!Array.isArray(value.tree) || !value.tree.every((node) => isPermissionNode(node))) {
    throw new HttpError('invalid-response')
  }
  return { items: value.items as Permission[], tree: value.tree as PermissionNode[] }
}
/** 授权集合及版本来自同一个服务端快照。 */
export async function rolePermissions(roleId: number, signal?: AbortSignal) {
  const value = await requestJson(`/roles/${roleId}/permissions`, { signal, requiresSession: true })
  if (
    !record(value) ||
    !id(value.version) ||
    !Array.isArray(value.permissions) ||
    !value.permissions.every(
      (v) =>
        record(v) && typeof v.code === 'string' && ['', 'own', 'all'].includes(String(v.scope)),
    )
  ) {
    throw new HttpError('invalid-response')
  }
  return { version: value.version, permissions: value.permissions as Grant[] }
}
/** 选择器读取全部启用角色，角色选项接口只提供摘要。 */
export async function roleOptions(signal: AbortSignal) {
  const rows: Role[] = []
  for (let page = 1; ; page++) {
    const result = await listRoles({ page, pageSize: 100, status: 'active' }, signal)
    rows.push(...result.items)
    if (rows.length >= result.total || !result.items.length) {
      return rows
    }
  }
}
/** 执行管理写入，只接受固定管理路径；成功后通知应用重新装载授权。 */
export async function writeAccess(input: AccessWrite) {
  if (
    !/^\/(users|roles|menus)(\/\d+(\/(roles|permissions|status|password-resets))?)?$/.test(
      input.path,
    )
  ) {
    throw new HttpError('invalid-response')
  }
  const value = await requestJson(input.path as `/${string}`, {
    method: input.method,
    json: input.body,
    requiresSession: true,
  })
  if (!versioned(value)) {
    throw new HttpError('invalid-response')
  }
  window.dispatchEvent(new Event('liteoms:access-changed'))
  return value
}
