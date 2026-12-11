/** 稳定路由标识与页面策略；标题只保存翻译键，角色扩展使用具名访问规则。 */
export type AccessKey = 'authenticated' | 'administrator'
export type ModuleId = 'home' | 'orders' | 'inventory' | 'catalog' | 'system'
export interface RouteMetadata {
  id: string
  path: string
  titleKey: string
  moduleId: ModuleId
  groupId: string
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
  access: AccessKey
  pinned: boolean
}
export const ROUTES = [
  {
    id: 'home',
    path: '/',
    titleKey: 'route.home',
    moduleId: 'home',
    groupId: 'home',
    iconKey: 'home',
    access: 'authenticated',
    pinned: true,
  },
  {
    id: 'products',
    path: '/products',
    titleKey: 'route.products',
    moduleId: 'catalog',
    groupId: 'products',
    iconKey: 'product',
    access: 'authenticated',
    pinned: false,
  },
  {
    id: 'inventory',
    path: '/inventory',
    titleKey: 'route.inventory',
    moduleId: 'inventory',
    groupId: 'stock',
    iconKey: 'stock',
    access: 'authenticated',
    pinned: false,
  },
  {
    id: 'warehouses',
    path: '/warehouses',
    titleKey: 'route.warehouses',
    moduleId: 'inventory',
    groupId: 'warehouse',
    iconKey: 'warehouse',
    access: 'authenticated',
    pinned: false,
  },
  {
    id: 'orders',
    path: '/orders',
    titleKey: 'route.orders',
    moduleId: 'orders',
    groupId: 'orders',
    iconKey: 'order',
    access: 'authenticated',
    pinned: false,
  },
  {
    id: 'channels',
    path: '/channels',
    titleKey: 'route.channels',
    moduleId: 'catalog',
    groupId: 'channels',
    iconKey: 'channel',
    access: 'administrator',
    pinned: false,
  },
  {
    id: 'imports',
    path: '/imports',
    titleKey: 'route.imports',
    moduleId: 'orders',
    groupId: 'imports',
    iconKey: 'import',
    access: 'administrator',
    pinned: false,
  },
  {
    id: 'dictionaries',
    path: '/dictionaries',
    titleKey: 'route.dictionaries',
    moduleId: 'system',
    groupId: 'config',
    iconKey: 'dictionary',
    access: 'administrator',
    pinned: false,
  },
  {
    id: 'users',
    path: '/users',
    titleKey: 'route.users',
    moduleId: 'system',
    groupId: 'access',
    iconKey: 'user',
    access: 'administrator',
    pinned: false,
  },
] as const satisfies readonly RouteMetadata[]

/** 页面实现必须覆盖已登记路由，新增菜单不能产生缺少组件的空页面。 */
export type RouteId = (typeof ROUTES)[number]['id']
