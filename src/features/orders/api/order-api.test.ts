import { afterEach, describe, expect, it, vi } from 'vitest'
import { getOrder, readPendingOrder, writeOrder } from './order-api'

afterEach(() => { vi.unstubAllGlobals(); sessionStorage.clear() })
describe('订单接口契约', () => {
  it('取消与发货路径使用订单 ID，正文不包含页面控制字段', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: 'order_state_conflict' }), { status: 409 }))
    vi.stubGlobal('fetch', fetcher)
    await expect(writeOrder({ kind: 'cancel', orderId: 7, body: { request_id: 'cancel-1', reason: '取消' } })).rejects.toMatchObject({ status: 409, code: 'order_state_conflict' })
    expect(fetcher.mock.calls[0][0]).toBe('/api/orders/7/cancellations')
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({ request_id: 'cancel-1', reason: '取消' })
    await expect(writeOrder({ kind: 'ship', orderId: 7, body: { request_id: 'ship-1' } })).rejects.toMatchObject({ status: 409 })
    expect(fetcher.mock.calls[1][0]).toBe('/api/orders/7/shipments')
  })
  it('拒绝不完整详情和损坏的恢复记录', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 1, total_amount: 9007199254740992 }))))
    await expect(getOrder(1, new AbortController().signal)).rejects.toMatchObject({ kind: 'invalid-response' })
    sessionStorage.setItem('bad', JSON.stringify({ kind: 'create', body: { request_id: 'x', warehouse_id: 1, items: [{ sku_id: 1, quantity: -1 }] } }))
    expect(readPendingOrder('bad')).toBeUndefined()
  })
})
