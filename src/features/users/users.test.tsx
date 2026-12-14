import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithAccess as render } from '../../../tests/access-fixtures'
import { listUsers, roleOptions, writeAccess } from '../access/api/access-api'
import type { ManagedUser } from '../access/api/access-api'
import { UsersPage } from './pages/UsersPage'
vi.mock('../access/api/access-api', () => ({
  listUsers: vi.fn(),
  roleOptions: vi.fn(),
  writeAccess: vi.fn(),
}))
/** 管理夹具包含安全版本，多角色和超级管理员保护信息。 */
const user: ManagedUser = {
  id: 2,
  username: 'operator',
  display_name: '业务用户',
  is_super_admin: false,
  status: 'active',
  version: 3,
  roles: [],
}
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listUsers).mockResolvedValue({
    items: [user],
    total: 21,
  })
  vi.mocked(writeAccess).mockResolvedValue({ id: 2, version: 4 })
  vi.mocked(roleOptions).mockResolvedValue([])
})
describe('新版多角色用户管理', () => {
  it('搜索与分页保留条件，重置清空条件', async () => {
    render(<UsersPage />)
    await screen.findByText('operator')
    fireEvent.change(screen.getByLabelText('账号 / 姓名'), { target: { value: 'oper' } })
    fireEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
    await waitFor(() =>
      expect(listUsers).toHaveBeenLastCalledWith(
        expect.objectContaining({ keyword: 'oper', page: 1 }),
        expect.any(AbortSignal),
      ),
    )
    fireEvent.click(within(screen.getByTitle('2')).getByRole('button'))
    await waitFor(() =>
      expect(listUsers).toHaveBeenLastCalledWith(
        expect.objectContaining({ keyword: 'oper', page: 2 }),
        expect.any(AbortSignal),
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: /^重\s*置$/ }))
    await waitFor(() => expect(vi.mocked(listUsers).mock.lastCall?.[0]?.keyword).toBeUndefined())
  })
  it('状态变更二次确认，提交当前版本和幂等标识', async () => {
    render(<UsersPage />)
    await screen.findByText('operator')
    fireEvent.click(screen.getByRole('button', { name: /停\s*用/ }))
    expect(writeAccess).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'OK' }))
    await waitFor(() =>
      expect(writeAccess).toHaveBeenCalledWith({
        path: '/users/2/status',
        method: 'PUT',
        body: { request_id: expect.any(String), version: 3, status: 'disabled' },
      }),
    )
  })
  it('超级管理员记录不提供编辑、分配、重置、停用和删除入口', async () => {
    vi.mocked(listUsers).mockResolvedValue({
      items: [{ ...user, is_super_admin: true }],
      total: 1,
    })
    render(<UsersPage />)
    await screen.findByText('operator')
    for (const name of ['编辑', '分配角色', '重置密码', '停用', '删除']) {
      expect(
        screen.queryByRole('button', { name: new RegExp(name.split('').join('\\s*')) }),
      ).toBeNull()
    }
  })
  it('创建普通账号携带姓名和幂等键，角色分配使用独立入口', async () => {
    render(<UsersPage />)
    await screen.findByText('operator')
    fireEvent.click(screen.getByRole('button', { name: '新增用户' }))
    const dialog = within(await screen.findByRole('dialog'))
    fireEvent.change(dialog.getByLabelText('账号'), { target: { value: 'new-user' } })
    fireEvent.change(dialog.getByLabelText('姓名'), { target: { value: '新用户' } })
    fireEvent.change(dialog.getByLabelText('初始密码'), { target: { value: 'password-123' } })
    fireEvent.click(dialog.getByRole('button', { name: '保存' }))
    await waitFor(() =>
      expect(writeAccess).toHaveBeenCalledWith({
        path: '/users',
        method: 'POST',
        body: {
          username: 'new-user',
          display_name: '新用户',
          password: 'password-123',
          request_id: expect.any(String),
          version: 0,
        },
      }),
    )
  })
})
