import { describe, expect, it } from 'vitest'
import type { NavigationNode } from '../../shared/access/access'
import { filterMenuTree } from './menu-tree'

/** 平铺夹具包含停用祖先、启用页面和无关模块，验证筛选与树上下文独立。 */
const rows: NavigationNode[] = [
  {
    id: 1,
    parent_id: null,
    code: 'system',
    type: 'module',
    name_zh: '系统',
    name_en: 'System',
    icon_key: '',
    route_id: '',
    sort: 1,
    status: 'inactive',
    version: 1,
    protected: false,
    children: [],
  },
  {
    id: 2,
    parent_id: 1,
    code: 'access',
    type: 'directory',
    name_zh: '权限',
    name_en: 'Access',
    icon_key: '',
    route_id: '',
    sort: 2,
    status: 'inactive',
    version: 1,
    protected: false,
    children: [],
  },
  {
    id: 3,
    parent_id: 2,
    code: 'user-list',
    type: 'page',
    name_zh: '用户管理',
    name_en: 'Users',
    icon_key: 'user',
    route_id: 'users',
    sort: 3,
    status: 'active',
    version: 1,
    protected: false,
    children: [],
  },
  {
    id: 4,
    parent_id: null,
    code: 'catalog',
    type: 'module',
    name_zh: '商品模块',
    name_en: 'Catalog',
    icon_key: '',
    route_id: '',
    sort: 4,
    status: 'active',
    version: 1,
    protected: false,
    children: [],
  },
]

describe('菜单过滤树', () => {
  it('三个条件取交集，保留停用祖先并自动展开匹配路径', () => {
    const view = filterMenuTree(rows, { keyword: ' USERS ', status: 'active', type: 'page' })
    expect(view.items.map((row) => row.id)).toEqual([1])
    expect(view.items[0].contextOnly).toBe(true)
    expect(view.items[0].status).toBe('inactive')
    expect(view.items[0].children[0].children[0].id).toBe(3)
    expect(view.items[0].children[0].children[0].contextOnly).toBe(false)
    expect(view.expandedKeys.sort()).toEqual([1, 2])
    expect(
      filterMenuTree(rows, { keyword: 'Users', status: 'inactive', type: 'page' }).items,
    ).toEqual([])
  })
  it('中文名称和编码按字面包含匹配，匹配目录不自动显示子页面', () => {
    expect(filterMenuTree(rows, { keyword: '用户' }).items[0].children[0].children[0].id).toBe(3)
    expect(filterMenuTree(rows, { keyword: 'USER-LIST' }).items[0].children[0].children[0].id).toBe(
      3,
    )
    expect(filterMenuTree(rows, { type: 'directory' }).items[0].children[0].children).toEqual([])
  })
  it('重置恢复完整树，不修改原始数据或编辑用父级集合', () => {
    const before = JSON.stringify(rows)
    filterMenuTree(rows, { keyword: 'Users' })
    const view = filterMenuTree(rows, {})
    expect(view.items.map((row) => row.id)).toEqual([1, 4])
    expect(view.expandedKeys).toEqual([])
    expect(view.items.every((row) => !row.contextOnly)).toBe(true)
    expect(JSON.stringify(rows)).toBe(before)
  })
})
