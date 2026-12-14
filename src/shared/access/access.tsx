import { createContext, useContext } from 'react'

/** 服务端导航节点只引用稳定路由标识，不接收任意组件路径。 */
export interface NavigationNode {
  id: number
  parent_id: number | null
  code: string
  type: 'module' | 'directory' | 'page'
  name_zh: string
  name_en: string
  icon_key: string
  route_id: string
  sort: number
  status: 'active' | 'inactive'
  version: number
  protected: boolean
  children: NavigationNode[]
}
/** 账号授权快照只存内存，不使用浏览器历史授权作为失败回退。 */
export interface AccessSnapshot {
  is_super_admin: boolean
  access_revision: number
  navigation_revision: number
  permissions: string[]
  data_scopes: Record<string, string>
  route_ids: string[]
  navigation: NavigationNode[]
}
/** 默认拒绝访问，页面按钮与路由守卫共用同一个快照。 */
export const AccessContext = createContext<AccessSnapshot | null>(null)
/** 按能力判断按钮显示，服务端仍执行最终授权。 */
export function useAccess() {
  const access = useContext(AccessContext)
  return {
    access,
    can: (permission: string) => access?.permissions.includes(permission) ?? false,
    all: (permission: string) => access?.data_scopes[permission] === 'all',
  }
}
