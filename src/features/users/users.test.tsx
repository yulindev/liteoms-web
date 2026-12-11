import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { HttpError } from '../../shared/api/http-client'

import { UsersPage } from './pages/UsersPage'
import { createOperator, deleteOperator, listUsers, setOperatorStatus } from './api/user-api'
import type { ManagedUser } from './api/user-api'

vi.mock('./api/user-api', () => ({
  createOperator: vi.fn(),
  deleteOperator: vi.fn(),
  listUsers: vi.fn(),
  setOperatorStatus: vi.fn(),
}))
/** 固定业务员验证表格筛选、校验及删除回退。 */
const operator: ManagedUser = {
  id: 2,
  username: 'operator',
  role: 'operator',
  status: 'active',
  created_at: '2026-12-08T00:00:00Z',
}
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listUsers).mockResolvedValue({ items: [operator], total: 21 })
})

describe('用户公共组件接入', () => {
  it('搜索后回第一页，分页保留筛选，重置清空条件', async () => {
    render(<UsersPage />)
    await screen.findByText('operator')
    fireEvent.change(screen.getByLabelText('账号'), { target: { value: 'oper' } })
    fireEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
    await waitFor(() =>
      expect(listUsers).toHaveBeenLastCalledWith(
        expect.objectContaining({ username: 'oper', page: 1 }),
        expect.any(AbortSignal),
      ),
    )
    await userEvent.click(within(screen.getByTitle('2')).getByRole('button'))
    await waitFor(() =>
      expect(listUsers).toHaveBeenLastCalledWith(
        expect.objectContaining({ username: 'oper', page: 2 }),
        expect.any(AbortSignal),
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: /重\s*置/ }))
    await waitFor(() =>
      expect(listUsers).toHaveBeenLastCalledWith(
        { page: 1, pageSize: 20 },
        expect.any(AbortSignal),
      ),
    )
  })
  it('新建保留字节校验和冲突输入，关闭后清除密码', async () => {
    vi.mocked(createOperator).mockRejectedValueOnce(new HttpError('http', 409))
    render(<UsersPage />)
    await screen.findByText('operator')
    fireEvent.click(screen.getByRole('button', { name: '新建业务员' }))
    let dialog = within(await screen.findByRole('dialog'))
    fireEvent.click(dialog.getByRole('button', { name: /创\s*建/ }))
    await dialog.findByText('请输入账号')
    expect(createOperator).not.toHaveBeenCalled()
    fireEvent.change(dialog.getByLabelText('账号'), { target: { value: '中'.repeat(22) } })
    fireEvent.change(dialog.getByLabelText('密码'), { target: { value: '123' } })
    fireEvent.click(dialog.getByRole('button', { name: /创\s*建/ }))
    await dialog.findByText('账号不能超过 64 字节')
    await dialog.findByText('密码长度须为 8 至 72 字节')
    expect(createOperator).not.toHaveBeenCalled()
    fireEvent.change(dialog.getByLabelText('账号'), { target: { value: 'existing' } })
    fireEvent.change(dialog.getByLabelText('密码'), { target: { value: 'password-123' } })
    fireEvent.click(dialog.getByRole('button', { name: /创\s*建/ }))
    await dialog.findByText('该账号已被使用，已删除账号的名称也会保留。')
    expect(createOperator).toHaveBeenCalledWith({ username: 'existing', password: 'password-123' })
    expect((dialog.getByLabelText('账号') as HTMLInputElement).value).toBe('existing')
    fireEvent.click(dialog.getByRole('button', { name: '取消' }))
    fireEvent.click(await screen.findByRole('button', { name: '放弃并继续' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: '新建业务员' }))
    dialog = within(await screen.findByRole('dialog'))
    expect((dialog.getByLabelText('密码') as HTMLInputElement).value).toBe('')
    expect((dialog.getByLabelText('账号') as HTMLInputElement).value).toBe('')
  })
  it('删除当前页最后一条后回退并重新请求有效页', async () => {
    let deleted = false
    vi.mocked(listUsers).mockImplementation(async (query) => ({
      items: deleted && query.page === 2 ? [] : [operator],
      total: deleted ? 20 : 21,
    }))
    vi.mocked(deleteOperator).mockImplementation(async () => {
      deleted = true
    })
    render(<UsersPage />)
    await screen.findByText('operator')
    await userEvent.click(within(screen.getByTitle('2')).getByRole('button'))
    await waitFor(() =>
      expect(listUsers).toHaveBeenLastCalledWith(
        { page: 2, pageSize: 20 },
        expect.any(AbortSignal),
      ),
    )
    await waitFor(() =>
      expect((screen.getByRole('button', { name: /删\s*除/ }) as HTMLButtonElement).disabled).toBe(
        false,
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: /删\s*除/ }))
    await screen.findByText('删除后账号无法登录，账号名称仍会保留。')
    expect(deleteOperator).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'OK' }))
    await waitFor(() => expect(deleteOperator).toHaveBeenCalledWith(2))
    await waitFor(() =>
      expect(listUsers).toHaveBeenLastCalledWith(
        { page: 1, pageSize: 20 },
        expect.any(AbortSignal),
      ),
    )
  })
  it('禁用先确认，再调用业务接口', async () => {
    vi.mocked(setOperatorStatus).mockResolvedValue(undefined)
    render(<UsersPage />)
    await screen.findByText('operator')
    fireEvent.click(screen.getByRole('button', { name: /禁\s*用/ }))
    await screen.findByText('禁用会撤销该账号的会话。')
    expect(setOperatorStatus).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'OK' }))
    await waitFor(() => expect(setOperatorStatus).toHaveBeenCalledWith(2, 'disabled'))
  })
})
