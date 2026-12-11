import { Alert, Button, Dropdown, Layout, Menu, Typography } from 'antd'
import { useLocation } from 'react-router'
import type { SessionUser } from '../features/auth/api/auth-api'
import { normalizePath, ROUTES } from './route-catalog'
import { RouteWorkspace } from './route-tabs/RouteWorkspace'

/** 当前会话及全局操作由应用层提供。 */
interface AdminLayoutProps {
  user: SessionUser
  isLoggingOut: boolean
  errorMessage?: string
  onLogout: () => Promise<void>
  onPasswordChanged: () => void
}
/** 菜单和页签共用路由目录，每个业务页面拥有独立缓存实例。 */
export function AdminLayout({ user, isLoggingOut, errorMessage, onLogout, onPasswordChanged }: AdminLayoutProps) {
  const { pathname } = useLocation()
  return <RouteWorkspace user={user} onLogout={onLogout} onPasswordChanged={onPasswordChanged}>{({ requestLogout, navigateTo, workspace }) => <Layout className="h-dvh min-h-dvh overflow-hidden" hasSider>
    <Layout.Sider theme="light" breakpoint="md" collapsedWidth={0}>
      <button onClick={() => navigateTo('/')} className="block w-full cursor-pointer border-0 bg-transparent px-5 py-4 text-left text-[18px] font-semibold text-inherit">LiteOMS</button>
      <nav aria-label="后台菜单"><Menu mode="inline" selectedKeys={[normalizePath(pathname)]} items={ROUTES.filter((route) => !route.admin || user.role === 'admin').map((route) => ({ key: route.path, label: route.title }))} onClick={({ key }) => navigateTo(key)} /></nav>
    </Layout.Sider>
    <Layout className="h-dvh min-w-0 overflow-hidden">
      <Layout.Header className="flex shrink-0 items-center justify-between gap-4 px-5 max-[768px]:ps-14">
        <Typography.Text strong className="text-[16px] text-white">LiteOMS 管理后台</Typography.Text>
        <Dropdown trigger={['click']} disabled={isLoggingOut} menu={{ items: [{ key: 'password', label: '修改密码', onClick: () => navigateTo('/change-password') }, { key: 'logout', label: '退出登录', onClick: requestLogout }] }}>
          <Button loading={isLoggingOut} className="max-w-[45%] overflow-hidden"><span className="truncate">{user.username}</span></Button>
        </Dropdown>
      </Layout.Header>
      {errorMessage && <Alert className="mb-4" type="error" showIcon title={errorMessage} />}
      {workspace}
    </Layout>
  </Layout>}</RouteWorkspace>
}
