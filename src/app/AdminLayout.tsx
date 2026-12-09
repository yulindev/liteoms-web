import { Alert, Button, Dropdown, Layout, Menu, Typography } from 'antd'
import { Link, Outlet, useLocation } from 'react-router'
import type { SessionUser } from '../features/auth/api/auth-api'

/** 后台布局接收当前用户和退出状态。 */
interface AdminLayoutProps {
  user: SessionUser
  isLoggingOut: boolean
  errorMessage?: string
  onLogout: () => Promise<void>
}

/** 按账号角色展示侧栏，当前路由内容通过 Outlet 渲染。 */
export function AdminLayout({ user, isLoggingOut, errorMessage, onLogout }: AdminLayoutProps) {
  // 当前路径用于同步菜单选中项。
  const { pathname } = useLocation()
  const menuItems = [{ key: '/', label: <Link to="/">工作台</Link> }]
  menuItems.push({ key: '/products', label: <Link to="/products">商品管理</Link> })
  menuItems.push({ key: '/inventory', label: <Link to="/inventory">库存管理</Link> })
  menuItems.push({ key: '/warehouses', label: <Link to="/warehouses">仓库管理</Link> })
  menuItems.push({ key: '/orders', label: <Link to="/orders">手工订单</Link> })
  if (user.role === 'admin') {
    menuItems.push({ key: '/users', label: <Link to="/users">用户管理</Link> })
  }

  return (
    <Layout className="dashboard" hasSider>
      <Layout.Sider theme="light" breakpoint="md" collapsedWidth={0}>
        <Link to="/" className="sidebar-brand">LiteOMS</Link>
        <nav aria-label="后台菜单">
          <Menu mode="inline" selectedKeys={[pathname]} items={menuItems} />
        </nav>
      </Layout.Sider>
      <Layout className="dashboard-body">
        <Layout.Header className="dashboard-header">
          <Typography.Text strong className="dashboard-brand">LiteOMS 管理后台</Typography.Text>
          <Dropdown
            trigger={['click']}
            disabled={isLoggingOut}
            menu={{ items: [{ key: 'password', label: <Link to="/change-password">修改密码</Link> }, { key: 'logout', label: '退出登录', onClick: () => void onLogout() }] }}
          >
            <Button loading={isLoggingOut} className="account-menu">{user.username}</Button>
          </Dropdown>
        </Layout.Header>
        <Layout.Content className="dashboard-content">
          {errorMessage && <Alert className="dashboard-error" type="error" showIcon title={errorMessage} />}
          <Outlet />
        </Layout.Content>
      </Layout>
    </Layout>
  )
}
