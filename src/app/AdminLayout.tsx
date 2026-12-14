import { useTranslation } from 'react-i18next'

import type { SessionUser } from '../features/auth/api/auth-api'

import { RouteWorkspace } from './workspace/RouteWorkspace'
import { AppShell } from './layout/AppShell'

/** 认证信息与工作区控制器在此组合，外壳不持有业务 API。 */
interface AdminLayoutProps {
  user: SessionUser
  isLoggingOut: boolean
  errorMessage?: string
  onLogout: () => Promise<void>
  onPasswordChanged: () => void
}
export function AdminLayout({
  user,
  isLoggingOut,
  errorMessage,
  onLogout,
  onPasswordChanged,
}: AdminLayoutProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  return (
    <RouteWorkspace
      user={user}
      onLogout={onLogout}
      onPasswordChanged={onPasswordChanged}
    >
      {({ requestLogout, openPassword, navigateTo, workspace }) => (
        <AppShell
          onPassword={openPassword}
          user={user}
          busy={isLoggingOut}
          error={errorMessage}
          navigateTo={navigateTo}
          logout={requestLogout}
          workspace={workspace}
        />
      )}
    </RouteWorkspace>
  )
}
