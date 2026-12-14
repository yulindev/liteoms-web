import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithAccess as render } from '../../../../tests/access-fixtures'
import { CachedPage } from '../../../app/workspace/CachedPage'
import { HttpError } from '../../../shared/api/http-client'
import { writeAccess } from '../api/access-api'
import { useAccessMutation } from './use-access-mutation'

vi.mock('../api/access-api', () => ({ writeAccess: vi.fn() }))

/** 真实 Activity 负责隐藏清理，模拟超时只隔离网络。 */
function Probe() {
  const mutation = useAccessMutation(() => {}, 'password-test')
  return (
    <>
      {mutation.notice}
      <button
        onClick={() =>
          void mutation.submit({
            path: '/users/2/password-resets',
            method: 'POST',
            body: { request_id: 'password-replay', version: 1, password: 'plain-password-123' },
          })
        }
      >
        提交重置
      </button>
    </>
  )
}

it('未知结果不持久化密码，Activity 隐藏后清理恢复输入并保留原请求', async () => {
  vi.mocked(writeAccess).mockRejectedValue(new HttpError('timeout'))
  const page = (active: boolean) => (
    <CachedPage
      active={active}
      owner="password-recovery"
    >
      <Probe />
    </CachedPage>
  )
  const view = render(page(true))
  fireEvent.click(screen.getByText('提交重置'))
  await screen.findByText('存在待确认操作，新操作已暂时禁用')
  const saved = sessionStorage.getItem('liteoms.access.pending.v1:1:password-test')!
  expect(saved).toContain('password-replay')
  expect(saved).not.toContain('plain-password-123')
  view.rerender(page(false))
  view.rerender(page(true))
  const input = await screen.findByLabelText('原操作密码')
  fireEvent.change(input, { target: { value: 'plain-password-123' } })
  view.rerender(page(false))
  view.rerender(page(true))
  await waitFor(() =>
    expect((screen.getByLabelText('原操作密码') as HTMLInputElement).value).toBe(''),
  )
  expect(sessionStorage.getItem('liteoms.access.pending.v1:1:password-test')).toContain(
    'password-replay',
  )
  expect(writeAccess).toHaveBeenCalledTimes(1)
})
