import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { HttpError } from '../../../shared/api/http-client'
import { getWarehouseOption } from '../api/warehouse-api'
import { useWarehouseValue } from './use-warehouse-value'

vi.mock('../api/warehouse-api', () => ({ getWarehouseOption: vi.fn() }))
/** 回显夹具覆盖启停仓，不依赖任何浏览器存储。 */
const row = (id: number) => ({
  id,
  code: `W${id}`,
  name: `仓库${id}`,
  status: 'inactive' as const,
  is_default: false,
})
beforeEach(() => {
  vi.mocked(getWarehouseOption).mockReset()
})
it('按 ID 回显停用仓，快速切换时旧响应不能覆盖新选择', async () => {
  let finish!: (value: ReturnType<typeof row>) => void
  vi.mocked(getWarehouseOption)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    .mockResolvedValueOnce(row(2))
  const hook = renderHook(({ id }) => useWarehouseValue(id, true), { initialProps: { id: 1 } })
  const signal = vi.mocked(getWarehouseOption).mock.calls[0]?.[1]
  await act(async () => hook.rerender({ id: 2 }))
  expect(signal?.aborted).toBe(true)
  expect(hook.result.current.item?.id).toBe(2)
  await act(async () => finish(row(1)))
  expect(hook.result.current.item?.id).toBe(2)
  expect(hook.result.current.item?.status).toBe('inactive')
})
it('网络失败保留已有回显并支持重试，明确区分 404', async () => {
  vi.mocked(getWarehouseOption)
    .mockResolvedValueOnce(row(1))
    .mockRejectedValueOnce(new HttpError('network'))
    .mockRejectedValueOnce(new HttpError('http', 404))
  const hook = renderHook(() => useWarehouseValue(1, true))
  await act(async () => {})
  await act(async () => hook.result.current.retry())
  expect(hook.result.current.state).toBe('error')
  expect(hook.result.current.item?.id).toBe(1)
  await act(async () => hook.result.current.retry())
  expect(hook.result.current.state).toBe('missing')
})
it('隐藏时取消回显，恢复后重新核对；清空后不保留旧仓库', async () => {
  vi.mocked(getWarehouseOption).mockResolvedValue(row(1))
  const hook = renderHook(
    ({ value, active }: { value: number | undefined; active: boolean }) =>
      useWarehouseValue(value, active),
    { initialProps: { value: 1 as number | undefined, active: true } },
  )
  await act(async () => {})
  const signal = vi.mocked(getWarehouseOption).mock.calls[0]?.[1]
  hook.rerender({ value: 1, active: false })
  expect(signal?.aborted).toBe(true)
  await act(async () => hook.rerender({ value: 1, active: true }))
  expect(getWarehouseOption).toHaveBeenCalledTimes(2)
  hook.rerender({ value: undefined, active: true })
  expect(hook.result.current.item).toBeUndefined()
})
