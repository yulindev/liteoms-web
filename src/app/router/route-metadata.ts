/** 稳定路由标识与本地组件策略；导航归属和展示名称由授权菜单树提供。 */
export type AccessKey = string
export type ModuleId = string
export interface RouteMetadata {
  id: string
  path: string
  titleKey: string
  iconKey:
    | 'home'
    | 'product'
    | 'stock'
    | 'warehouse'
    | 'order'
    | 'channel'
    | 'import'
    | 'dictionary'
    | 'user'
    | 'role'
    | 'menu'
  access: AccessKey
  pinned: boolean
}
export const ROUTES = [
  {
    id: 'home',
    path: '/',
    titleKey: 'route.home',
    iconKey: 'home',
    access: 'home',
    pinned: true,
  },
  {
    id: 'products',
    path: '/products',
    titleKey: 'route.products',
    iconKey: 'product',
    access: 'products',
    pinned: false,
  },
  {
    id: 'inventory',
    path: '/inventory',
    titleKey: 'route.inventory',
    iconKey: 'stock',
    access: 'inventory',
    pinned: false,
  },
  {
    id: 'warehouses',
    path: '/warehouses',
    titleKey: 'route.warehouses',
    iconKey: 'warehouse',
    access: 'warehouses',
    pinned: false,
  },
  {
    id: 'orders',
    path: '/orders',
    titleKey: 'route.orders',
    iconKey: 'order',
    access: 'orders',
    pinned: false,
  },
  {
    id: 'channels',
    path: '/channels',
    titleKey: 'route.channels',
    iconKey: 'channel',
    access: 'channels',
    pinned: false,
  },
  {
    id: 'imports',
    path: '/imports',
    titleKey: 'route.imports',
    iconKey: 'import',
    access: 'imports',
    pinned: false,
  },
  {
    id: 'dictionaries',
    path: '/dictionaries',
    titleKey: 'route.dictionaries',
    iconKey: 'dictionary',
    access: 'dictionaries',
    pinned: false,
  },
  {
    id: 'users',
    path: '/users',
    titleKey: 'route.users',
    iconKey: 'user',
    access: 'users',
    pinned: false,
  },
  {
    id: 'roles',
    path: '/roles',
    titleKey: 'route.roles',
    iconKey: 'role',
    access: 'roles',
    pinned: false,
  },
  {
    id: 'menus',
    path: '/menus',
    titleKey: 'route.menus',
    iconKey: 'menu',
    access: 'menus',
    pinned: false,
  },
] as const satisfies readonly RouteMetadata[]

/** 页面实现必须覆盖已登记路由，新增菜单不能产生缺少组件的空页面。 */
export type RouteId = (typeof ROUTES)[number]['id']
