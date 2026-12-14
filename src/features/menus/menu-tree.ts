import type { NavigationNode } from '../../shared/access/access'

/** 菜单筛选只作用于列表，编辑与父级校验继续使用完整原始数据。 */
export interface MenuFilters {
  keyword?: string
  status?: NavigationNode['status']
  type?: NavigationNode['type']
}
/** 上下文父节点保留真实状态，仅增加展示标记。 */
export interface MenuRow extends NavigationNode {
  contextOnly: boolean
  children: MenuRow[]
}

/** 多条件取交集，裁剪不匹配分支并保留祖先；目录匹配不隐式匹配其子节点。 */
export function filterMenuTree(rows: NavigationNode[], filters: MenuFilters) {
  // 关键词按字面包含匹配中英文名称和编码，忽略大小写与首尾空格。
  const keyword = filters.keyword?.trim().toLowerCase() ?? ''
  const active = !!(keyword || filters.status || filters.type)
  const groups = new Map<number | null, NavigationNode[]>()
  for (const row of rows) {
    const siblings = groups.get(row.parent_id) ?? []
    siblings.push(row)
    groups.set(row.parent_id, siblings)
  }
  // 有可见子节点的祖先会在查询后自动展开，顺序沿用服务端排序。
  const expandedKeys: number[] = []
  function visit(parent: number | null): MenuRow[] {
    return (groups.get(parent) ?? []).flatMap((row) => {
      const children = visit(row.id)
      const matches =
        (!keyword ||
          [row.name_zh, row.name_en, row.code].some((value) =>
            value.toLowerCase().includes(keyword),
          )) &&
        (!filters.status || row.status === filters.status) &&
        (!filters.type || row.type === filters.type)
      if (!matches && !children.length) {
        return []
      }
      if (active && children.length) {
        expandedKeys.push(row.id)
      }
      return [{ ...row, children, contextOnly: !matches }]
    })
  }
  const items = visit(null)
  return { items, expandedKeys, active }
}
