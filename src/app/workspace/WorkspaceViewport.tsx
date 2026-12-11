import { useTranslation } from 'react-i18next'

import type { SessionUser } from '../../features/auth/api/auth-api'
import { allowedRoute } from '../router/route-access'
import { RouteView } from '../router/route-registry'

import { CachedPage } from './CachedPage'
import type { useWorkspaceController } from './use-workspace-controller'

/** WorkspaceViewport 的展示数据与交互回调，请求仍由所属业务管理。 */
interface WorkspaceViewportProps {
  user: SessionUser
  controller: ReturnType<typeof useWorkspaceController>
  onPasswordChanged: () => void
}

/** 页面实例按路由和刷新版本标识，不随主题、语言、模块导航改变。 */
export function WorkspaceViewport({
  user,
  controller: c,
  onPasswordChanged,
}: WorkspaceViewportProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      {c.tabs
        .filter((tab) => tab.visited)
        .map((tab) => (
          <CachedPage
            key={tab.path + ':' + tab.version}
            owner={c.owner(tab.path, tab.version)}
            active={tab.path === c.current}
          >
            <RouteView
              location={tab.location}
              user={user}
              onPasswordChanged={onPasswordChanged}
              navigateTo={(path) => void c.navigateTo(path)}
            />
          </CachedPage>
        ))}
      {!allowedRoute(c.current, user) && (
        <CachedPage
          key={c.current}
          owner={c.owner(c.current, 0)}
          active
        >
          <RouteView
            location={c.location}
            user={user}
            onPasswordChanged={onPasswordChanged}
            navigateTo={(path) => void c.navigateTo(path)}
          />
        </CachedPage>
      )}
    </div>
  )
}
