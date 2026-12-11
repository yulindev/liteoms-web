import { afterEach, describe, expect, it, vi } from 'vitest'

import { listInventory, writeInventory } from './inventory-api'

afterEach(() => vi.unstubAllGlobals())
describe('库存 API 契约', () => {
  it('列表参数使用后端字段并拒绝不安全的数量', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              id: 10,
              warehouse_id: 1,
              warehouse_name: '一仓',
              sku_name: '默认',
              price: 100,
              sku_id: 1,
              sku_code: 'S1',
              product_name: '杯子',
              on_hand: 10,
              reserved: 2,
              available: 8,
              version: 1,
            },
          ],
          total: 1,
        }),
        { status: 200 },
      ),
    )
    vi.stubGlobal('fetch', fetcher)
    const result = await listInventory(
      { page: 2, pageSize: 10, sku_code: 'S1' },
      new AbortController().signal,
    )
    expect(result.items[0].available).toBe(8)
    expect(fetcher.mock.calls[0][0]).toBe('/api/inventory?page=2&page_size=10&sku_code=S1')
    fetcher.mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              id: 10,
              warehouse_id: 1,
              warehouse_name: '一仓',
              sku_name: '默认',
              price: 100,
              sku_id: 1,
              sku_code: 'S1',
              product_name: '杯子',
              on_hand: 9007199254740992,
              reserved: 0,
              available: 9007199254740992,
              version: 1,
            },
          ],
          total: 1,
        }),
      ),
    )
    await expect(
      listInventory({ page: 1, pageSize: 20 }, new AbortController().signal),
    ).rejects.toMatchObject({ kind: 'invalid-response' })
  })
  it('写入路径和正文不混入前端字段，并保留后端冲突码', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 'inventory_version_conflict',
          error: '内部消息不直接展示',
        }),
        { status: 409 },
      ),
    )
    vi.stubGlobal('fetch', fetcher)
    await expect(
      writeInventory({
        inventoryId: 3,
        kind: 'adjustments',
        request_id: 'test-id',
        target_on_hand: 5,
        version: 2,
        reason: '盘点',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'inventory_version_conflict' })
    expect(fetcher.mock.calls[0][0]).toBe('/api/inventory/3/adjustments')
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({
      request_id: 'test-id',
      target_on_hand: 5,
      version: 2,
      reason: '盘点',
    })
  })
})
