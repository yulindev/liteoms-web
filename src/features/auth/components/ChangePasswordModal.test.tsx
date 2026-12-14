import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { HttpError } from '../../../shared/api/http-client'
import { changePassword } from '../api/auth-api'
import { ChangePasswordModal } from './ChangePasswordModal'

vi.mock('../api/auth-api', () => ({ changePassword: vi.fn() }))
beforeEach(() => vi.resetAllMocks())
/** 填入受控密码字段，实际提交仍经过 SchemaForm 原生校验。 */
function fill() {
  for (const [label, value] of [
    ['当前密码', 'old-password'],
    ['新密码', 'new-password'],
    ['确认新密码', 'new-password'],
  ]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  }
}

it('修改期间互斥提交和关闭，成功后通知清理会话', async () => {
  let finish!: () => void
  vi.mocked(changePassword).mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve
      }),
  )
  const onSuccess = vi.fn(),
    onClose = vi.fn()
  render(
    <ChangePasswordModal
      onSuccess={onSuccess}
      onClose={onClose}
      beforeSubmit={async () => true}
      onSignIn={vi.fn()}
    />,
  )
  fill()
  fireEvent.click(screen.getByRole('button', { name: '确认修改' }))
  await waitFor(() => expect(changePassword).toHaveBeenCalledTimes(1))
  expect(changePassword).toHaveBeenCalledWith('old-password', 'new-password')
  expect((screen.getByRole('button', { name: '取消' }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: '确认修改' }))
  fireEvent.click(screen.getByRole('button', { name: '取消' }))
  expect(onClose).not.toHaveBeenCalled()
  finish()
  await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
})
it('明确校验失败保留可修正输入，结果未知则清空密码并禁止重发', async () => {
  vi.mocked(changePassword)
    .mockRejectedValueOnce(new HttpError('http', 400))
    .mockRejectedValueOnce(new HttpError('timeout'))
  const onSignIn = vi.fn(async () => {})
  render(
    <ChangePasswordModal
      onSuccess={vi.fn()}
      onClose={vi.fn()}
      beforeSubmit={async () => true}
      onSignIn={onSignIn}
    />,
  )
  fill()
  fireEvent.click(screen.getByRole('button', { name: '确认修改' }))
  await screen.findByText('当前密码错误或新密码格式无效。')
  expect((screen.getByLabelText('新密码') as HTMLInputElement).value).toBe('new-password')
  fireEvent.click(screen.getByRole('button', { name: '确认修改' }))
  await screen.findByText('暂时无法确认修改结果，请重新登录后检查。')
  expect((screen.getByLabelText('新密码') as HTMLInputElement).value).toBe('')
  expect((screen.getByRole('button', { name: '确认修改' }) as HTMLButtonElement).disabled).toBe(
    true,
  )
  fireEvent.click(screen.getByRole('button', { name: '重新登录' }))
  expect(onSignIn).toHaveBeenCalledTimes(1)
  expect(changePassword).toHaveBeenCalledTimes(2)
})
it('关闭后重新挂载密码为空，业务页保护拒绝时不发请求', async () => {
  const props = {
    onSuccess: vi.fn(),
    onClose: vi.fn(),
    beforeSubmit: vi.fn(async () => false),
    onSignIn: vi.fn(async () => {}),
  }
  const view = render(<ChangePasswordModal {...props} />)
  fill()
  fireEvent.click(screen.getByRole('button', { name: '确认修改' }))
  await waitFor(() => expect(props.beforeSubmit).toHaveBeenCalledTimes(1))
  expect(changePassword).not.toHaveBeenCalled()
  view.unmount()
  render(<ChangePasswordModal {...props} />)
  expect((screen.getByLabelText('当前密码') as HTMLInputElement).value).toBe('')
})
