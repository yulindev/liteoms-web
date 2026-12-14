import type * as HttpClientModule from '../../shared/api/http-client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithAccess as render } from '../../../tests/access-fixtures'
import { MenusPage } from '../menus/pages/MenusPage'
import { RolesPage } from '../roles/pages/RolesPage'
import { listMenus, listRoles, writeAccess } from './api/access-api'
import { requestJson } from '../../shared/api/http-client'
import type { NavigationNode } from '../../shared/access/access'

vi.mock('./api/access-api', () => ({
  listMenus: vi.fn(),
  listRoles: vi.fn(),
  writeAccess: vi.fn(),
  listUsers: vi.fn(),
}))
vi.mock('../../shared/api/http-client', async (importOriginal) => ({
  ...(await importOriginal<typeof HttpClientModule>()),
  requestJson: vi.fn(),
}))

/** 固定管理版本，用于验证完整资料替换不会混入展示字段。 */
const module: NavigationNode = {
  id: 4,
  parent_id: null,
  code: 'inventory',
  type: 'module',
  name_zh: '库存模块',
  name_en: 'Inventory',
  route_id: '',
  icon_key: 'stock',
  sort: 4,
  status: 'active',
  version: 7,
  protected: false,
  children: [],
}
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listMenus).mockResolvedValue([module])
  vi.mocked(listRoles).mockResolvedValue({
    items: [
      {
        id: 2,
        code: 'warehouse',
        name: '仓库作业员',
        description: '仓库操作',
        status: 'active',
        version: 3,
      },
    ],
    total: 1,
  })
  vi.mocked(requestJson).mockResolvedValue({
    items: { inventory: 'inventory:read' },
    icon_keys: { stock: true },
  })
  vi.mocked(writeAccess).mockResolvedValue({ id: 4, version: 8 })
})

describe('授权管理公共组件接入', () => {
  it('菜单编辑回填并携带版本，模块根节点不发送页面路由', async () => {
    render(<MenusPage />)
    await screen.findByText('库存模块')
    fireEvent.click(screen.getByRole('button', { name: /编\s*辑/ }))
    const dialog = within(await screen.findByRole('dialog'))
    expect((dialog.getByLabelText('中文名称') as HTMLInputElement).value).toBe('库存模块')
    fireEvent.change(dialog.getByLabelText('中文名称'), { target: { value: '仓储模块' } })
    fireEvent.click(dialog.getByRole('button', { name: '保存' }))
    await waitFor(() =>
      expect(writeAccess).toHaveBeenCalledWith({
        path: '/menus/4',
        method: 'PUT',
        body: {
          request_id: expect.any(String),
          version: 7,
          parent_id: null,
          code: 'inventory',
          type: 'module',
          name_zh: '仓储模块',
          name_en: 'Inventory',
          route_id: '',
          icon_key: 'stock',
          sort: 4,
        },
      }),
    )
  })
  it('角色资料独立于授权集合，编辑保留编码和版本', async () => {
    render(<RolesPage />)
    await screen.findByText('仓库作业员')
    fireEvent.click(screen.getByRole('button', { name: /编\s*辑/ }))
    const dialog = within(await screen.findByRole('dialog'))
    fireEvent.change(dialog.getByLabelText('名称'), { target: { value: '仓库主管' } })
    fireEvent.click(dialog.getByRole('button', { name: '保存' }))
    await waitFor(() =>
      expect(writeAccess).toHaveBeenCalledWith({
        path: '/roles/2',
        method: 'PUT',
        body: {
          request_id: expect.any(String),
          version: 3,
          code: 'warehouse',
          name: '仓库主管',
          description: '仓库操作',
        },
      }),
    )
  })
})
