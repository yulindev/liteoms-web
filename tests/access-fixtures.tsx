import { render as testingRender } from '@testing-library/react'
import type { RenderOptions } from '@testing-library/react'
import type { ReactNode } from 'react'
import { AccessContext } from '../src/shared/access/access'
import { UserScopeContext } from '../src/shared/hooks/user-scope'
import type { SessionUser } from '../src/features/auth/api/auth-api'
import type { AccessSnapshot, NavigationNode } from '../src/shared/access/access'

/** 明确的测试授权目录，生产代码不提供角色字符串兼容或隐式全部授权。 */
const permissions = [
  'product:read',
  'product:create',
  'product:update',
  'product:status',
  'sku:read',
  'sku:write',
  'inventory:read',
  'inventory:admit',
  'inventory:receipt',
  'inventory:adjust',
  'warehouse:read',
  'warehouse:write',
  'warehouse:status',
  'warehouse:default',
  'order:read',
  'order:create',
  'order:cancel',
  'order:ship',
  'channel:read',
  'channel:store-write',
  'channel:mapping-write',
  'import:read',
  'import:submit',
  'import:retry',
  'import:reparse',
  'dictionary:read',
  'dictionary:write',
  'dictionary:status',
  'user:read',
  'user:create',
  'user:update',
  'user:status',
  'user:delete',
  'user:reset-password',
  'role:read',
  'role:write',
  'role:status',
  'menu:read',
  'menu:write',
  'menu:status',
]
/** 固定测试树保留既有布局文案，让测试只关注新授权协议和导航行为。 */
export function sessionFixture(username = 'tester', admin = true): SessionUser {
  let nextId = 10
  const node = (
    code: string,
    name: string,
    type: NavigationNode['type'],
    parent: number | null,
    route = '',
  ): NavigationNode => ({
    id: nextId++,
    parent_id: parent,
    code,
    type,
    name_zh: name,
    name_en:
      (
        {
          首页: 'Home',
          商品管理: 'Products',
          库存管理: 'Inventory',
          仓库管理: 'Warehouses',
          订单管理: 'Orders',
          渠道与映射: 'Channels and mappings',
          导入与异常: 'Imports and exceptions',
          字典管理: 'Dictionaries',
          用户管理: 'Users',
          角色管理: 'Roles',
          菜单管理: 'Menus',
          工作台: 'Workspace',
          基础资料: 'Master data',
          库存履约: 'Inventory operations',
          订单中心: 'Orders',
          系统管理: 'System',
        } as Record<string, string>
      )[name] ?? name,
    icon_key:
      route === 'products'
        ? 'product'
        : route === 'inventory'
          ? 'stock'
          : route === 'warehouses'
            ? 'warehouse'
            : route === 'home'
              ? 'home'
              : 'user',
    route_id: route,
    sort: 0,
    status: 'active',
    version: 1,
    protected: route === 'home',
    children: [],
  })
  const modules = [
    ['home', '工作台', ['home', '首页']],
    ['catalog', '基础资料', ['products', '商品管理'], ['channels', '渠道与映射']],
    ['inventory', '库存履约', ['inventory', '库存管理'], ['warehouses', '仓库管理']],
    ['orders', '订单中心', ['orders', '订单管理'], ['imports', '导入与异常']],
    [
      'system',
      '系统管理',
      ['users', '用户管理'],
      ['dictionaries', '字典管理'],
      ['roles', '角色管理'],
      ['menus', '菜单管理'],
    ],
  ] as const
  const navigation = modules
    .map(([code, name, ...pages]) => {
      const root = node(code, name, 'module', null)
      root.children = pages
        .filter(
          ([route]) =>
            admin || ['home', 'products', 'inventory', 'warehouses', 'orders'].includes(route),
        )
        .map(([route, title]) => node('page-' + route, title, 'page', root.id, route))
      return root
    })
    .filter((root) => root.children.length)
  const routes = navigation.flatMap((root) => root.children.map((child) => child.route_id))
  const grants = admin
    ? permissions
    : [
        'product:read',
        'inventory:read',
        'warehouse:read',
        'order:read',
        'order:create',
        'order:cancel',
      ]
  const access: AccessSnapshot = {
    is_super_admin: admin,
    access_revision: 1,
    navigation_revision: 1,
    permissions: grants,
    data_scopes: Object.fromEntries(
      grants.map((code) => [
        code,
        code === 'order:read' || code === 'order:cancel' ? (admin ? 'all' : 'own') : '',
      ]),
    ),
    route_ids: routes,
    navigation,
  }
  return {
    id: admin ? 1 : 2,
    username,
    display_name: username,
    is_super_admin: admin,
    roles: [],
    access,
  }
}
/** 业务组件测试明确提供能力快照，应用集成测试仍通过真实登录接口装载授权。 */
export function renderWithAccess(ui: ReactNode, options?: RenderOptions) {
  return testingRender(ui, { wrapper: AccessFixtureProvider, ...options })
}

/** 使用 Testing Library wrapper 保证 rerender 时不丢失认证作用域。 */
function AccessFixtureProvider({ children }: { children: ReactNode }) {
  return (
    <UserScopeContext value="1">
      <AccessContext value={sessionFixture().access}>{children}</AccessContext>
    </UserScopeContext>
  )
}
