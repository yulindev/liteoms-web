import { Result, Spin } from 'antd'
import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import type { Location } from 'react-router'
import type { SessionUser } from '../features/auth/api/auth-api'
import { ChangePasswordPage } from '../features/auth/pages/ChangePasswordPage'
import { HomePage } from './HomePage'

/** 菜单与标签共享路径、标题和访问范围，实际接口仍由服务端鉴权。 */
export const ROUTES = [
  { path: '/', title: '工作台', admin: false, pinned: true },
  { path: '/products', title: '商品管理', admin: false, pinned: false },
  { path: '/inventory', title: '库存管理', admin: false, pinned: false },
  { path: '/warehouses', title: '仓库管理', admin: false, pinned: false },
  { path: '/orders', title: '订单管理', admin: false, pinned: false },
  { path: '/channels', title: '渠道店铺', admin: true, pinned: false },
  { path: '/imports', title: '导入与异常', admin: true, pinned: false },
  { path: '/dictionaries', title: '字典管理', admin: true, pinned: false },
  { path: '/users', title: '用户管理', admin: true, pinned: false },
] as const
/** 延迟模块在真正激活时加载，恢复记录不预先挂载全部页面。 */
const Products = lazy(() => import('../features/products/pages/ProductsPage').then(({ ProductsPage }) => ({ default: ProductsPage })))
const Inventory = lazy(() => import('../features/inventory/pages/InventoryPage').then(({ InventoryPage }) => ({ default: InventoryPage })))
const Warehouses = lazy(() => import('../features/warehouses/pages/WarehousesPage').then(({ WarehousesPage }) => ({ default: WarehousesPage })))
const Orders = lazy(() => import('../features/orders/pages/OrdersPage').then(({ OrdersPage }) => ({ default: OrdersPage })))
const Channels = lazy(() => import('../features/channels/pages/ChannelStoresPage').then(({ ChannelStoresPage }) => ({ default: ChannelStoresPage })))
const Imports = lazy(() => import('../features/imports/pages/ImportsPage').then(({ ImportsPage }) => ({ default: ImportsPage })))
const Dictionaries = lazy(() => import('../features/dictionaries/pages/DictionaryPage').then(({ DictionaryPage }) => ({ default: DictionaryPage })))
const Users = lazy(() => import('../features/users/pages/UsersPage').then(({ UsersPage }) => ({ default: UsersPage })))
/** 统一规范菜单路径，仅去掉末尾斜线。 */
export function normalizePath(path: string) { return path === '/' ? path : path.replace(/\/+$/, '') }
/** 只允许恢复已知且当前账号可访问的业务菜单。 */
export function allowedRoute(path: string, user: SessionUser) { return ROUTES.find((route) => route.path === normalizePath(path) && (!route.admin || user.role === 'admin')) }
/** 每个缓存实例用自己的 Routes location，防止隐藏页面读取其他标签的匹配上下文。 */
export function RouteView({ location, user, onPasswordChanged }: { location: Location; user: SessionUser; onPasswordChanged: () => void }) {
  const admin = user.role === 'admin'
  return <Suspense fallback={<Spin aria-label="正在加载页面" />}><Routes location={location}>
    <Route path="/" element={<HomePage user={user} />} />
    <Route path="/products" element={<Products canEdit={admin} />} />
    <Route path="/inventory" element={<Inventory canEdit={admin} username={user.username} />} />
    <Route path="/warehouses" element={<Warehouses canEdit={admin} />} />
    <Route path="/orders" element={<Orders isAdmin={admin} username={user.username} />} />
    <Route path="/channels" element={admin ? <Channels /> : <Result status="403" title="没有渠道管理权限" />} />
    <Route path="/imports" element={admin ? <Imports username={user.username} /> : <Result status="403" title="没有导入管理权限" />} />
    <Route path="/dictionaries" element={admin ? <Dictionaries username={user.username} /> : <Result status="403" title="没有字典管理权限" />} />
    <Route path="/users" element={admin ? <Users /> : <Result status="403" title="没有用户管理权限" />} />
    <Route path="/change-password" element={<ChangePasswordPage onSuccess={onPasswordChanged} />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></Suspense>
}
