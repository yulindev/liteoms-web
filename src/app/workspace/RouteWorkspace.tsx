import { useState } from 'react'
import { ChangePasswordModal } from '../../features/auth/components/ChangePasswordModal'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'

import type { SessionUser } from '../../features/auth/api/auth-api'

import { useWorkspaceController } from './use-workspace-controller'
import { WorkspaceTabs } from './WorkspaceTabs'
import { WorkspaceViewport } from './WorkspaceViewport'

/** RouteWorkspace 的展示数据与交互回调，请求仍由所属业务管理。 */
interface RouteWorkspaceProps {
  user: SessionUser
  onPasswordChanged: () => void
  onLogout: () => Promise<void>
  children: (controls: {
    openPassword: () => void
    requestLogout: () => void
    navigateTo: (path: string) => void
    workspace: ReactNode
  }) => ReactNode
}

/** 组合页签、视口与控制器，布局只获得统一导航及退出入口。 */
export function RouteWorkspace({
  user,
  onPasswordChanged,
  onLogout,
  children,
}: RouteWorkspaceProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [passwordOpen, setPasswordOpen] = useState(false)
  const controller = useWorkspaceController({ user, onLogout })
  const workspace = (
    <>
      <WorkspaceTabs
        user={user}
        controller={controller}
      />
      <WorkspaceViewport
        user={user}
        controller={controller}
      />
      {controller.modalContext}
      {controller.messageContext}
    </>
  )
  return (
    <>
      {passwordOpen && (
        <ChangePasswordModal
          onClose={() => setPasswordOpen(false)}
          onSuccess={onPasswordChanged}
          beforeSubmit={controller.confirmSessionEnd}
          onSignIn={onLogout}
        />
      )}{' '}
      {children({
        openPassword: () => setPasswordOpen(true),
        requestLogout: () => void controller.requestLogout(),
        navigateTo: (path) => void controller.navigateTo(path),
        workspace,
      })}
    </>
  )
}
