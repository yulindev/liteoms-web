import type { AccessSnapshot } from '../../../shared/access/access'
import { isAccessSnapshot } from '../../../shared/access/validation'
import { record, id } from '../../../shared/api/validation'
import { t } from '../../../shared/i18n'
import { HttpError, requestJson } from '../../../shared/api/http-client'

/** 登录表单提交的账号和原始密码。 */
export interface LoginCredentials {
  username: string
  password: string
}

/** 当前会话用户。角色用于展示，权限由 API 判定。 */
export interface SessionUser {
  username: string
  id: number
  display_name: string
  is_super_admin: boolean
  roles: { id: number; code: string; name: string }[]
  access: AccessSnapshot
}

/** 提交凭据，成功时由浏览器接收服务端设置的会话 Cookie。 */
export async function login(credentials: LoginCredentials): Promise<void> {
  await requestJson('/auth/login', {
    method: 'POST',
    json: credentials,
  })
}

/** 查询当前会话，401 代表未登录，其他失败交由调用方反馈。 */
export async function getSessionUser(signal?: AbortSignal): Promise<SessionUser | null> {
  try {
    // 接口响应来自外部，先校验页面实际依赖的字段。
    const user = await requestJson('/auth/me', { signal })

    if (
      !record(user) ||
      !id(user.id) ||
      typeof user.username !== 'string' ||
      typeof user.display_name !== 'string' ||
      typeof user.is_super_admin !== 'boolean' ||
      !Array.isArray(user.roles) ||
      !user.roles.every(
        (role) =>
          record(role) &&
          id(role.id) &&
          typeof role.code === 'string' &&
          typeof role.name === 'string',
      )
    ) {
      throw new Error(t('当前用户响应格式无效'))
    }
    const access = await requestJson('/auth/access', { signal, requiresSession: true })
    if (!isAccessSnapshot(access)) {
      throw new Error(t('当前用户响应格式无效'))
    }
    return {
      id: user.id,
      username: user.username,
      display_name: user.display_name,
      is_super_admin: user.is_super_admin,
      roles: user.roles as SessionUser['roles'],
      access,
    }
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) {
      return null
    }

    throw error
  }
}

/** 请求服务端撤销会话，已失效的会话等同于退出完成。 */
export async function logout(): Promise<void> {
  try {
    await requestJson('/auth/logout', { method: 'POST' })
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401) {
      throw error
    }
  }
}

/** 修改密码并撤销当前用户的全部会话。 */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await requestJson('/auth/change-password', {
    method: 'POST',
    json: { current_password: currentPassword, new_password: newPassword },
    requiresSession: true,
  })
}
