import { afterEach, describe, expect, it, vi } from 'vitest'
import dayjs from 'dayjs'

import { ORDER_DETAIL } from '../../../../tests/fixtures/order'

import { listOrders, getOrder, readPendingOrder, writeOrder } from './order-api'

afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})
describe('订单接口契约', () => {
  it('取消与发货使用明细 ID、数量和期望版本，正文不包含页面控制字段', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ code: 'order_version_conflict' }), { status: 409 }),
      )
    vi.stubGlobal('fetch', fetcher)
    const body = {
      request_id: 'cancel-1',
      expected_order_version: 0,
      items: [{ order_item_id: 13, quantity: 1 }],
      reason: '取消',
      carrier_name: '',
      tracking_no: '',
      remark: '',
    }
    await expect(writeOrder({ kind: 'cancel', orderId: 7, body })).rejects.toMatchObject({
      status: 409,
      code: 'order_version_conflict',
    })
    expect(fetcher.mock.calls[0][0]).toBe('/api/orders/7/cancellations')
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual(body)
    await expect(
      writeOrder({ kind: 'ship', orderId: 7, body: { ...body, request_id: 'ship-1', reason: '' } }),
    ).rejects.toMatchObject({ status: 409 })
    expect(fetcher.mock.calls[1][0]).toBe('/api/orders/7/shipments')
  })
  it('拒绝数量不守恒的详情和损坏的恢复记录', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ ...ORDER_DETAIL, remaining_quantity: 3 })),
        ),
    )
    await expect(getOrder(7, new AbortController().signal)).rejects.toMatchObject({
      kind: 'invalid-response',
    })
    sessionStorage.setItem(
      'bad',
      JSON.stringify({
        kind: 'create',
        body: { request_id: 'x', warehouse_id: 1, items: [{ sku_id: 1, quantity: -1 }] },
      }),
    )
    expect(readPendingOrder('bad')).toBeUndefined()
  })
})

/** 区间仅在 HTTP 参数适配时拆分，清空后不遗留任何端点。 */
it('请求组装拆分原生时间区间，保留时区和分页且不传递表单字段', async () => {
  const fetcher = vi
    .fn()
    .mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ items: [], total: 0 }))),
    )
  vi.stubGlobal('fetch', fetcher)
  const start = dayjs('2026-12-10T08:30:00+08:00'),
    end = dayjs('2026-12-11T09:00:00+08:00')
  await listOrders(
    { page: 2, pageSize: 20, created_range: [start, end] },
    new AbortController().signal,
  )
  const url = new URL(fetcher.mock.calls[0][0], 'http://test.local')
  expect(url.searchParams.get('created_from')).toBe('2026-12-10T00:30:00.000Z')
  expect(url.searchParams.get('created_to')).toBe('2026-12-11T01:00:00.000Z')
  expect(url.searchParams.get('page')).toBe('2')
  expect(url.searchParams.has('created_range')).toBe(false)
  await listOrders({ page: 1, pageSize: 20, created_range: null }, new AbortController().signal)
  const cleared = new URL(fetcher.mock.calls[1][0], 'http://test.local')
  expect(cleared.searchParams.has('created_from')).toBe(false)
  expect(cleared.searchParams.has('created_to')).toBe(false)
})
