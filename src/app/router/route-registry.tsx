import { safeSearch } from '../workspace/tab-storage'
import { authorizedRoutes, menuLabel } from '../navigation/authorized-navigation'
import { useAccess } from '../../shared/access/access'
import { useTranslation } from 'react-i18next'
import { Result, Spin } from 'antd'
import { lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import { Route, Routes, useNavigate } from 'react-router'
import type { Location } from 'react-router'

import { navigationIcon } from '../layout/navigation-icons'
import { t } from '../../shared/i18n'
import type { SessionUser } from '../../features/auth/api/auth-api'
import { HomePage } from '../../features/dashboard/pages/HomePage'

import { ROUTES } from './route-metadata'
import type { RouteId } from './route-metadata'
import { canAccess } from './route-access'

/** 延迟模块在真正激活时加载，恢复记录不预先挂载全部页面。 */
const Products = lazy(() =>
  import('../../features/products/pages/ProductsPage').then(({ ProductsPage }) => ({
    default: ProductsPage,
  })),
)
const Inventory = lazy(() =>
  import('../../features/inventory/pages/InventoryPage').then(({ InventoryPage }) => ({
    default: InventoryPage,
  })),
)
const Warehouses = lazy(() =>
  import('../../features/warehouses/pages/WarehousesPage').then(({ WarehousesPage }) => ({
    default: WarehousesPage,
  })),
)
const Orders = lazy(() =>
  import('../../features/orders/pages/OrdersPage').then(({ OrdersPage }) => ({
    default: OrdersPage,
  })),
)
const Channels = lazy(() =>
  import('../../features/channels/pages/ChannelStoresPage').then(({ ChannelStoresPage }) => ({
    default: ChannelStoresPage,
  })),
)
const Imports = lazy(() =>
  import('../../features/imports/pages/ImportsPage').then(({ ImportsPage }) => ({
    default: ImportsPage,
  })),
)
const Dictionaries = lazy(() =>
  import('../../features/dictionaries/pages/DictionaryPage').then(({ DictionaryPage }) => ({
    default: DictionaryPage,
  })),
)
const Users = lazy(() =>
  import('../../features/users/pages/UsersPage').then(({ UsersPage }) => ({ default: UsersPage })),
)

const Roles = lazy(() =>
  import('../../features/roles/pages/RolesPage').then(({ RolesPage }) => ({ default: RolesPage })),
)
const Menus = lazy(() =>
  import('../../features/menus/pages/MenusPage').then(({ MenusPage }) => ({ default: MenusPage })),
)
/** RouteView 的展示数据与交互回调，请求仍由所属业务管理。 */
interface RouteViewProps {
  location: Location
  user: SessionUser
  navigateTo: (path: string) => void
}

/** 每个缓存实例用自己的 Routes location，防止隐藏页面读取其他标签的匹配上下文。 */
export function RouteView({ location, user, navigateTo }: RouteViewProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  const { i18n } = useTranslation()

  const { can, all } = useAccess()
  const navigate = useNavigate()
  /** 业务页更新查询采用 replace，不创建新页签或销毁 Activity 实例。 */
  function replaceQuery(path: string, search: string) {
    void navigate({ pathname: path, search: safeSearch(path, search) }, { replace: true })
  }
  // 页面注册与展示分开，访问规则统一取自元数据，防止菜单可见性与路由守卫漂移。
  const pages: Record<RouteId, ReactNode> = {
    home: (
      <HomePage
        onNavigate={navigateTo}
        quickLinks={authorizedRoutes(user)
          .filter((entry) => !entry.route.pinned)
          .map((entry) => ({
            path: entry.route.path,
            titleKey: menuLabel(entry.menu, i18n.language),
            icon: navigationIcon(entry.menu.icon_key),
          }))}
      />
    ),
    products: (
      <Products
        canEdit={['product:create', 'product:update', 'product:status', 'sku:write'].some(can)}
      />
    ),
    inventory: (
      <Inventory
        onQueryChange={(search) => replaceQuery('/inventory', search)}
        search={location.search}
        canEdit={['inventory:admit', 'inventory:receipt', 'inventory:adjust'].some(can)}
        username={user.username}
      />
    ),
    warehouses: (
      <Warehouses
        canEdit={['warehouse:write', 'warehouse:status', 'warehouse:default'].some(can)}
      />
    ),
    orders: (
      <Orders
        onQueryChange={(search) => replaceQuery('/orders', search)}
        search={location.search}
        canReadAll={all('order:read')}
        username={user.username}
      />
    ),
    channels: <Channels />,
    imports: (
      <Imports
        onQueryChange={(search) => replaceQuery('/imports', search)}
        search={location.search}
        username={user.username}
      />
    ),
    dictionaries: <Dictionaries username={user.username} />,
    users: <Users />,
    roles: <Roles />,
    menus: <Menus />,
  }
  const denied: Record<string, string> = {
    channels: '没有渠道管理权限',
    imports: '没有导入管理权限',
    dictionaries: '没有字典管理权限',
    users: '没有用户管理权限',
  }
  return (
    <Suspense fallback={<Spin aria-label={t('正在加载页面')} />}>
      <Routes location={location}>
        {ROUTES.map((route) => (
          <Route
            key={route.id}
            path={route.path}
            element={
              canAccess(route.access, user) ? (
                pages[route.id]
              ) : (
                <Result
                  status="403"
                  title={t(denied[route.id] ?? '当前账号没有操作权限。')}
                />
              )
            }
          />
        ))}
        <Route
          path="*"
          element={
            <Result
              status="404"
              title={t('页面不存在')}
            />
          }
        />
      </Routes>
    </Suspense>
  )
}
