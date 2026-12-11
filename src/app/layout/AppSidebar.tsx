import { Menu } from 'antd'
import { useTranslation } from 'react-i18next'

import type { SessionUser } from '../../features/auth/api/auth-api'
import type { ModuleId } from '../router/route-metadata'
import { MODULES } from '../navigation/navigation-config'
import { moduleRoutes } from '../navigation/navigation-selectors'

import { navigationIcon } from './navigation-icons'

/** AppSidebar 的展示数据与交互回调，请求仍由所属业务管理。 */
interface AppSidebarProps {
  user: SessionUser
  moduleId: ModuleId
  selected: string
  collapsed: boolean
  onNavigate: (path: string) => void
}

/** 左侧组标题只用于视觉分区；折叠后移除组标题，保留图标及原生文字提示。 */
export function AppSidebar({ user, moduleId, selected, collapsed, onNavigate }: AppSidebarProps) {
  const { t } = useTranslation()
  const routes = moduleRoutes(moduleId, user)
  const groups = MODULES.find((module) => module.id === moduleId)?.groups ?? []
  const children = (group: string) =>
    routes
      .filter((route) => route.groupId === group)
      .map((route) => ({
        key: route.path,
        icon: navigationIcon(route.iconKey),
        label: t(route.titleKey),
        title: t(route.titleKey),
      }))
  const items =
    collapsed || moduleId === 'home'
      ? routes.map((route) => ({
          key: route.path,
          icon: navigationIcon(route.iconKey),
          label: t(route.titleKey),
          title: t(route.titleKey),
        }))
      : groups
          .filter((group) => children(group).length)
          .map((group) => ({
            key: group,
            type: 'group' as const,
            label: t('group.' + group),
            children: children(group),
          }))
  return (
    <nav
      aria-label={t('shell.menu')}
      className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-3"
    >
      <Menu
        mode="inline"
        inlineCollapsed={collapsed}
        selectedKeys={[selected]}
        items={items}
        className="border-e-0 bg-transparent"
        onClick={({ key }) => onNavigate(key)}
      />
    </nav>
  )
}
