import type { ReactNode } from 'react'
import { useAccess } from './access'

/** 能力门禁仅控制交互入口，不克隆按钮或替代服务端鉴权。 */
export function PermissionGate({
  permission,
  children,
}: {
  permission: string
  children: ReactNode
}) {
  const { can } = useAccess()
  return can(permission) ? children : null
}
