import { BaseDrawer } from '../../shared/ui/base-drawer/BaseDrawer'
import { Alert, Button, Grid, Tooltip } from 'antd'
import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'

import type { SessionUser } from '../../features/auth/api/auth-api'
import type { ModuleId } from '../router/route-metadata'
import { allowedRoute, normalizePath } from '../router/route-access'
import {
  moduleDestination,
  rememberRoute,
  sidebarStorageKey,
} from '../navigation/navigation-selectors'

import { AppLogo } from './AppLogo'
import { AppSidebar } from './AppSidebar'
import { ModuleNavigation } from './ModuleNavigation'
import { HeaderActions } from './HeaderActions'

/** AppShell 的展示数据与交互回调，请求仍由所属业务管理。 */
interface AppShellProps {
  user: SessionUser
  busy: boolean
  error?: string
  navigateTo: (path: string) => void
  onPassword: () => void
  logout: () => void
  workspace: ReactNode
}

/** 外壳只管理布局和导航偏好，业务查询及页签销毁保护由调用方负责。 */
export function AppShell({
  user,
  busy,
  error,
  navigateTo,
  onPassword,
  logout,
  workspace,
}: AppShellProps) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const screens = Grid.useBreakpoint()
  const mobile = screens.lg === false
  const compact = screens.xl === false
  const current = normalizePath(pathname)
  const currentRoute = allowedRoute(current, user)
  const moduleId = currentRoute?.moduleId
  const [drawer, setDrawer] = useState(false)
  // 会话存储不可用时仍保留本次页面生命周期内的模块最近访问。
  const recent = useRef(new Map<ModuleId, string>())
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return sessionStorage.getItem(sidebarStorageKey(user)) === 'true'
    } catch {
      return false
    }
  })
  useEffect(() => {
    const route = allowedRoute(current, user)
    if (route) {
      recent.current.set(route.moduleId, route.path)
    }
    rememberRoute(current, user)
    setDrawer(false)
  }, [current, user])
  useEffect(() => {
    if (!mobile) {
      setDrawer(false)
    }
  }, [mobile])
  function toggle() {
    if (mobile) {
      setDrawer(true)
      return
    }
    setCollapsed((value) => {
      try {
        sessionStorage.setItem(sidebarStorageKey(user), String(!value))
      } catch {
        /* 内存布局可用。 */
      }
      return !value
    })
  }
  function switchModule(id: ModuleId) {
    const remembered = recent.current.get(id)
    navigateTo(
      remembered && allowedRoute(remembered, user)?.moduleId === id
        ? remembered
        : moduleDestination(id, user),
    )
  }
  const sidebar = moduleId && !currentRoute?.pinned
  return (
    <div className="flex h-dvh min-h-dvh overflow-hidden bg-[var(--app-bg)] text-[var(--app-text)]">
      {!mobile && (
        <aside
          className={
            collapsed || !sidebar
              ? 'flex w-16 shrink-0 flex-col border-0 border-e border-solid border-[var(--app-border)] bg-[var(--app-surface)]'
              : 'flex w-[232px] shrink-0 flex-col border-0 border-e border-solid border-[var(--app-border)] bg-[var(--app-surface)]'
          }
        >
          <AppLogo onHome={() => navigateTo('/')} />
          {sidebar && (
            <AppSidebar
              user={user}
              moduleId={moduleId}
              selected={current}
              collapsed={collapsed}
              onNavigate={navigateTo}
            />
          )}
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-3 border-0 border-b border-solid border-[var(--app-border)] bg-[var(--app-surface)] px-3">
          {mobile && (
            <div className="w-10 shrink-0">
              <AppLogo onHome={() => navigateTo('/')} />
            </div>
          )}
          <Tooltip
            title={t(
              collapsed && !mobile ? 'shell.expand' : mobile ? 'shell.mobile' : 'shell.collapse',
            )}
          >
            <Button
              type="text"
              aria-label={t(
                collapsed && !mobile ? 'shell.expand' : mobile ? 'shell.mobile' : 'shell.collapse',
              )}
              icon={collapsed || mobile ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={toggle}
            />
          </Tooltip>
          <div className="flex min-w-0 flex-1 items-center">
            <ModuleNavigation
              user={user}
              selected={moduleId}
              compact={compact}
              onSelect={switchModule}
            />
          </div>
          <HeaderActions
            user={user}
            busy={busy}
            compact={mobile}
            onPassword={onPassword}
            onLogout={logout}
          />
        </header>
        {error && (
          <Alert
            type="error"
            showIcon
            title={error}
          />
        )}
        {workspace}
      </div>
      <BaseDrawer
        mode="navigation"
        size="small"
        footer={null}
        title={t('shell.menu')}
        open={mobile && drawer}
        onRequestClose={() => setDrawer(false)}
        placement="left"
        styles={{ body: { padding: 0 } }}
      >
        <AppSidebar
          user={user}
          moduleId={moduleId ?? String(user.access.navigation[0]?.id ?? '')}
          selected={current}
          collapsed={false}
          onNavigate={(path) => {
            if (path === current) {
              setDrawer(false)
            } else {
              navigateTo(path)
            }
          }}
        />
      </BaseDrawer>
    </div>
  )
}
