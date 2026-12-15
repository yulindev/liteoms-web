import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { listWarehouses } from '../api/warehouse-api'
import { useWarehouseOptions } from './use-warehouse-options'

vi.mock('../api/warehouse-api', () => ({ listWarehouses: vi.fn() }))
/** 虚构选项用于检查 ID 去重，不依赖真实仓库数据。 */
const row = (id: number) => ({
  id,
  code: `W${id}`,
  name: `仓库${id}`,
  status: 'active' as const,
  is_default: false,
})
beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(listWarehouses).mockReset()
})
afterEach(() => {
  vi.useRealTimers()
})
it('首次展开才读取，输入只执行尾沿防抖，分页不重复追加', async () => {
  vi.mocked(listWarehouses).mockResolvedValue({ items: [row(1)], total: 40 })
  const hook = renderHook(({ open }) => useWarehouseOptions(open), {
    initialProps: { open: false },
  })
  expect(listWarehouses).not.toHaveBeenCalled()
  await act(async () => hook.rerender({ open: true }))
  act(() => {
    hook.result.current.search('上')
    hook.result.current.search('上海')
    hook.result.current.more()
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(299)
  })
  expect(listWarehouses).toHaveBeenCalledTimes(1)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1)
  })
  expect(listWarehouses).toHaveBeenLastCalledWith(
    { page: 1, pageSize: 20, keyword: '上海' },
    expect.any(AbortSignal),
    true,
  )
  vi.mocked(listWarehouses).mockResolvedValue({ items: [row(1), row(2)], total: 40 })
  await act(async () => {
    hook.result.current.more()
    hook.result.current.more()
  })
  expect(listWarehouses).toHaveBeenCalledTimes(3)
  expect(hook.result.current.items.map((item) => item.id)).toEqual([1, 2])
})
it('取消旧请求并拒绝旧关键词的迟到响应，隐藏后清理防抖', async () => {
  let finish!: (value: { items: ReturnType<typeof row>[]; total: number }) => void
  vi.mocked(listWarehouses).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  const hook = renderHook(({ open }) => useWarehouseOptions(open), { initialProps: { open: true } })
  const firstSignal = vi.mocked(listWarehouses).mock.calls[0]?.[1]
  vi.mocked(listWarehouses).mockResolvedValue({ items: [row(2)], total: 1 })
  act(() => hook.result.current.search('二仓'))
  expect(firstSignal?.aborted).toBe(true)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300)
  })
  await act(async () => finish({ items: [row(1)], total: 1 }))
  expect(hook.result.current.items.map((item) => item.id)).toEqual([2])
  act(() => hook.result.current.search('不会请求'))
  hook.rerender({ open: false })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300)
  })
  expect(listWarehouses).toHaveBeenCalledTimes(2)
})
it('分页失败保留已有选项，重试原页', async () => {
  vi.mocked(listWarehouses)
    .mockResolvedValueOnce({ items: [row(1)], total: 30 })
    .mockRejectedValueOnce(new Error('network'))
    .mockResolvedValueOnce({ items: [row(2)], total: 30 })
  const hook = renderHook(() => useWarehouseOptions(true))
  await act(async () => {})
  await act(async () => hook.result.current.more())
  expect(hook.result.current.error).toBe(true)
  expect(hook.result.current.items.map((item) => item.id)).toEqual([1])
  await act(async () => hook.result.current.retry())
  expect(vi.mocked(listWarehouses).mock.lastCall?.[0]?.page).toBe(2)
  expect(hook.result.current.items.map((item) => item.id)).toEqual([1, 2])
})

it('防抖等待中关闭再展开后，分页不会被遗留等待标记阻止', async () => {
  vi.mocked(listWarehouses).mockResolvedValue({ items: [row(1)], total: 40 })
  const hook = renderHook(({ open }) => useWarehouseOptions(open), { initialProps: { open: true } })
  await act(async () => {})
  act(() => hook.result.current.search('尚未发出'))
  hook.rerender({ open: false })
  await act(async () => hook.rerender({ open: true }))
  await act(async () => hook.result.current.more())
  expect(vi.mocked(listWarehouses).mock.lastCall?.[0]?.page).toBe(2)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300)
  })
  expect(listWarehouses).toHaveBeenCalledTimes(3)
})
