import type { SessionUser } from '../../features/auth/api/auth-api'
import type { NavigationNode } from '../../shared/access/access'
import { ROUTES } from '../router/route-metadata'

/** 展平授权树，保持后台顺序；目录移动只影响导航，不改变页面组件身份。 */
export function authorizedRoutes(user: SessionUser) {
  const result: { route: (typeof ROUTES)[number]; menu: NavigationNode; module: NavigationNode }[] =
    []
  function visit(node: NavigationNode, module: NavigationNode) {
    const route = ROUTES.find((item) => item.id === node.route_id)
    if (node.type === 'page' && route && user.access.route_ids.includes(route.id)) {
      result.push({ route, menu: node, module })
    }
    for (const child of node.children) {
      visit(child, module)
    }
  }
  for (const module of user.access.navigation) {
    visit(module, module)
  }
  return result
}
/** 导航标题来自双语配置，语言改变不会重新挂载页面。 */
export function menuLabel(node: NavigationNode, language: string) {
  return language.startsWith('en') ? node.name_en : node.name_zh
}
