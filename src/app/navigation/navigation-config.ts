import type { ModuleId } from '../router/route-metadata'
/** 模块和组分离于页面注册表，后续菜单管理通过稳定 routeId 引用已注册页面。 */
export const MODULES: readonly {
  id: ModuleId
  titleKey: string
  defaultRouteId: string
  groups: readonly string[]
}[] = [
  { id: 'home', titleKey: 'nav.home', defaultRouteId: 'home', groups: ['home'] },
  { id: 'orders', titleKey: 'nav.orders', defaultRouteId: 'orders', groups: ['orders', 'imports'] },
  {
    id: 'inventory',
    titleKey: 'nav.inventory',
    defaultRouteId: 'inventory',
    groups: ['stock', 'warehouse'],
  },
  {
    id: 'catalog',
    titleKey: 'nav.catalog',
    defaultRouteId: 'products',
    groups: ['products', 'channels'],
  },
  { id: 'system', titleKey: 'nav.system', defaultRouteId: 'users', groups: ['access', 'config'] },
]
