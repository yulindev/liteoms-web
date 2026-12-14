import { Menu } from 'antd'
import type { MenuProps } from 'antd'
import { useTranslation } from 'react-i18next'
import { useEffect, useMemo, useState } from 'react'
import type { SessionUser } from '../../features/auth/api/auth-api'
import type { NavigationNode } from '../../shared/access/access'
import { ROUTES } from '../router/route-metadata'
import { menuLabel } from '../navigation/authorized-navigation'
import { navigationIcon } from './navigation-icons'
/** 递归目录由原生 Menu.SubMenu 渲染，折叠提示和键盘导航沿用 Ant Design。 */
export function AppSidebar({
  user,
  moduleId,
  selected,
  collapsed,
  onNavigate,
}: {
  user: SessionUser
  moduleId: string
  selected: string
  collapsed: boolean
  onNavigate: (path: string) => void
}) {
  const { t, i18n } = useTranslation()
  function items(nodes: NavigationNode[]): MenuProps['items'] {
    return nodes.flatMap((node) => {
      const route = ROUTES.find((item) => item.id === node.route_id)
      if (node.type === 'page' && !route) {
        return []
      }
      return [
        {
          key: route?.path ?? 'menu:' + node.id,
          icon: navigationIcon(node.icon_key),
          label: menuLabel(node, i18n.language),
          title: menuLabel(node, i18n.language),
          ...(node.type === 'page' ? {} : { children: items(node.children) }),
        },
      ]
    })
  }
  const module = user.access.navigation.find((item) => String(item.id) === moduleId)
  // 深层地址自动展开祖先，用户仍可主动展开或收起其他目录。
  const ancestors = useMemo(() => {
    function find(nodes: NavigationNode[], parents: string[]): string[] | undefined {
      for (const node of nodes) {
        if (ROUTES.find((route) => route.id === node.route_id)?.path === selected) {
          return parents
        }
        const match = find(node.children, [...parents, 'menu:' + node.id])
        if (match) {
          return match
        }
      }
    }
    return find(module?.children ?? [], []) ?? []
  }, [module, selected])
  const [openKeys, setOpenKeys] = useState<string[]>(ancestors)
  useEffect(() => {
    setOpenKeys(ancestors)
  }, [ancestors])
  return (
    <nav
      aria-label={t('shell.menu')}
      className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-3"
    >
      <Menu
        mode="inline"
        inlineCollapsed={collapsed}
        selectedKeys={[selected]}
        openKeys={openKeys}
        onOpenChange={setOpenKeys}
        items={items(module?.children ?? [])}
        className="border-e-0 bg-transparent"
        onClick={({ key }) => {
          if (key.startsWith('/')) {
            onNavigate(key)
          }
        }}
      />
    </nav>
  )
}
