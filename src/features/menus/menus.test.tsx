import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type * as HttpClient from '../../shared/api/http-client'
import { renderWithAccess as render } from '../../../tests/access-fixtures'
import { listMenus } from '../access/api/access-api'
import { MenusPage } from './pages/MenusPage'

vi.mock('../access/api/access-api', () => ({ listMenus: vi.fn(), writeAccess: vi.fn() }))
vi.mock('../../shared/api/http-client', async (original) => ({
  ...(await original<typeof HttpClient>()),
  requestJson: vi.fn(async () => ({ items: { users: 'user:read' }, icon_keys: { user: true } })),
}))
beforeEach(() => {
  vi.mocked(listMenus).mockResolvedValue([
    {
      id: 1,
      parent_id: null,
      code: 'system',
      type: 'module',
      name_zh: '系统模块',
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
      code: 'users',
      type: 'page',
      name_zh: '用户页面',
      name_en: 'Users',
      icon_key: 'user',
      route_id: 'users',
      sort: 2,
      status: 'active',
      version: 1,
      protected: false,
      children: [],
    },
    {
      id: 3,
      parent_id: null,
      code: 'other',
      type: 'module',
      name_zh: '其他模块',
      name_en: 'Other',
      icon_key: '',
      route_id: '',
      sort: 3,
      status: 'active',
      version: 1,
      protected: false,
      children: [],
    },
  ])
})

it('查询保留祖先且展开，编辑仍可选完整父级，重置恢复树且不重复请求', async () => {
  render(<MenusPage />)
  await screen.findByText('其他模块')
  fireEvent.change(screen.getByLabelText('名称 / 编码'), { target: { value: ' USERS ' } })
  fireEvent.mouseDown(screen.getByLabelText('状态'))
  fireEvent.click(await screen.findByText('启用', { selector: '.ant-select-item-option-content' }))
  fireEvent.mouseDown(screen.getByLabelText('菜单类型'))
  fireEvent.click(await screen.findByText('页面', { selector: '.ant-select-item-option-content' }))
  fireEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
  await screen.findByText('用户页面')
  expect(screen.getByText('系统模块')).toBeTruthy()
  expect(screen.getByText('父级上下文')).toBeTruthy()
  expect(screen.queryByText('其他模块')).toBeNull()
  const row = screen.getByText('用户页面').closest('tr')!
  fireEvent.click(within(row).getByRole('button', { name: /编\s*辑/ }))
  const dialog = within(await screen.findByRole('dialog'))
  fireEvent.mouseDown(dialog.getByLabelText('父菜单'))
  await screen.findByText('其他模块')
  fireEvent.click(dialog.getByRole('button', { name: '取消' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  fireEvent.click(screen.getByRole('button', { name: /^重\s*置$/ }))
  await screen.findByText('其他模块')
  expect(screen.queryByText('父级上下文')).toBeNull()
  expect(listMenus).toHaveBeenCalledTimes(1)
})
