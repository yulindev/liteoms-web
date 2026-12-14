import { record, id } from '../api/validation'
import type { AccessSnapshot, NavigationNode } from './access'

/** 限制服务端导航深度和字段，未知 route_id 会在本地注册表匹配时忽略。 */
function isNode(value: unknown, depth = 0): value is NavigationNode {
  return (
    depth < 64 &&
    record(value) &&
    id(value.id) &&
    (value.parent_id === null || id(value.parent_id)) &&
    typeof value.code === 'string' &&
    ['module', 'directory', 'page'].includes(String(value.type)) &&
    typeof value.name_zh === 'string' &&
    typeof value.name_en === 'string' &&
    typeof value.icon_key === 'string' &&
    typeof value.route_id === 'string' &&
    typeof value.sort === 'number' &&
    (value.status === 'active' || value.status === 'inactive') &&
    id(value.version) &&
    typeof value.protected === 'boolean' &&
    Array.isArray(value.children) &&
    value.children.every((child) => isNode(child, depth + 1))
  )
}
/** 校验授权快照，失败时由登录守卫阻止进入应用。 */
export function isAccessSnapshot(value: unknown): value is AccessSnapshot {
  return (
    record(value) &&
    typeof value.is_super_admin === 'boolean' &&
    id(value.access_revision) &&
    id(value.navigation_revision) &&
    Array.isArray(value.permissions) &&
    value.permissions.every((code) => typeof code === 'string') &&
    Array.isArray(value.route_ids) &&
    value.route_ids.every((code) => typeof code === 'string') &&
    record(value.data_scopes) &&
    Object.values(value.data_scopes).every(
      (scope) => scope === '' || scope === 'own' || scope === 'all',
    ) &&
    Array.isArray(value.navigation) &&
    value.navigation.every((node) => isNode(node))
  )
}
