import { Dropdown, Tabs } from 'antd'
import { useTranslation } from 'react-i18next'

import type { SessionUser } from '../../features/auth/api/auth-api'
import { authorizedRoutes, menuLabel } from '../navigation/authorized-navigation'
import { allowedRoute } from '../router/route-access'

import type { useWorkspaceController } from './use-workspace-controller'

/** 页签只展示路由标识对应的动态标题，不持久化翻译结果。 */
export function WorkspaceTabs({
  user,
  controller: c,
}: {
  user: SessionUser
  controller: ReturnType<typeof useWorkspaceController>
}) {
  const { t, i18n } = useTranslation()
  return (
    <div className="shrink-0 border-0 border-b border-solid border-[var(--app-border)] bg-[var(--app-surface)] max-[576px]:px-3">
      <Tabs
        classNames={{ header: 'mb-0', body: 'hidden' }}
        type="editable-card"
        hideAdd
        activeKey={allowedRoute(c.current, user) ? c.current : undefined}
        onChange={(path) => void c.navigateTo(path)}
        onEdit={(path, action) => {
          if (action === 'remove' && typeof path === 'string') {
            void c.perform(path, 'close')
          }
        }}
        items={c.tabs.map((tab) => ({
          key: tab.path,
          closable: tab.path !== '/',
          label: (
            <Dropdown
              trigger={['contextMenu']}
              menu={{
                items: [
                  ...(tab.path === c.current ? [{ key: 'refresh', label: t('刷新') }] : []),
                  { key: 'others', label: t('关闭其他') },
                  { key: 'all', label: t('关闭所有') },
                ],
                onClick: ({ key }) => {
                  if (key === 'refresh' || key === 'others' || key === 'all') {
                    void c.perform(tab.path, key)
                  }
                },
              }}
            >
              <span
                data-route-tab-label="true"
                className="inline-block px-1 py-0.5"
              >
                {(() => {
                  const entry = authorizedRoutes(user).find((item) => item.route.path === tab.path)
                  return entry ? menuLabel(entry.menu, i18n.language) : ''
                })()}
              </span>
            </Dropdown>
          ),
        }))}
      />
    </div>
  )
}
