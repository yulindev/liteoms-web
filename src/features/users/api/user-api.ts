import { HttpError, requestJson } from '../../../shared/api/http-client'
import type { LoginCredentials } from '../../auth/api/auth-api'

/** 用户列表可查询的账号状态。 */
export type UserStatus = 'active' | 'disabled'

/** 管理员用户列表的一条记录。 */
export interface ManagedUser {
  id: number
  username: string
  role: 'admin' | 'operator'
  status: UserStatus
  created_at: string
}

/** API 列表分页参数以及可选搜索条件。 */
export interface UserQuery {
  page: number
  pageSize: number
  username?: string
  status?: UserStatus
}

/** 校验表格使用的字段，避免以失真的数字 ID 执行写操作。 */
function isManagedUser(value: unknown): value is ManagedUser {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'number' &&
    Number.isSafeInteger(value.id) &&
    value.id > 0 &&
    'username' in value &&
    typeof value.username === 'string' &&
    'role' in value &&
    (value.role === 'admin' || value.role === 'operator') &&
    'status' in value &&
    (value.status === 'active' || value.status === 'disabled') &&
    'created_at' in value &&
    typeof value.created_at === 'string' &&
    Number.isFinite(Date.parse(value.created_at))
  )
}

/** 按关键词、状态和页码查询用户，支持取消已过时的读请求。 */
export async function listUsers(
  query: UserQuery,
  signal: AbortSignal,
): Promise<{ items: ManagedUser[]; total: number }> {
  // OpenAPI 使用 page_size 作为每页条数参数。
  const params = new URLSearchParams({
    page: String(query.page),
    page_size: String(query.pageSize),
  })
  if (query.username) {
    params.set('username', query.username)
  }
  if (query.status) {
    params.set('status', query.status)
  }

  // 分页响应来自外部，校验后再交给页面。
  const result = await requestJson('/users', { query: params, signal, requiresSession: true })
  if (
    typeof result !== 'object' ||
    result === null ||
    !('items' in result) ||
    !Array.isArray(result.items) ||
    !result.items.every(isManagedUser) ||
    !('total' in result) ||
    typeof result.total !== 'number' ||
    !Number.isSafeInteger(result.total) ||
    result.total < 0
  ) {
    throw new HttpError('invalid-response')
  }

  return { items: result.items, total: result.total }
}

/** 创建业务员，角色由服务器设置。 */
export async function createOperator(credentials: LoginCredentials) {
  await requestJson('/users', { method: 'POST', json: credentials, requiresSession: true })
}

/** 启用业务员或禁用并撤销其既有会话。 */
export async function setOperatorStatus(id: number, status: UserStatus) {
  await requestJson(`/users/${id}/status`, {
    method: 'PATCH',
    json: { status },
    requiresSession: true,
  })
}

/** 逻辑删除业务员，服务端保留历史记录和账号名。 */
export async function deleteOperator(id: number) {
  await requestJson(`/users/${id}`, { method: 'DELETE', requiresSession: true })
}
