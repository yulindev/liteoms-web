import { expect, it } from 'vitest'
import { encodeQuery } from '../../shared/utils/query-search'
import { safeSearch } from './tab-storage'

it('手动查询与导航参数使用同一规范顺序，不因重排再次应用条件', () => {
  const encoded = encodeQuery({
    source_type: 'manual',
    warehouse_id: 1,
    work_view: 'first',
    created_from: '2026-12-14T16:00:00Z',
    created_to: '2026-12-15T16:00:00Z',
  })
  expect(safeSearch('/orders', encoded)).toBe(encoded)
  expect(safeSearch('/orders', safeSearch('/orders', encoded))).toBe(encoded)
})
it('合法中文查询不会因 URL 编码膨胀而丢失', () => {
  const reference = '查'.repeat(200)
  const encoded = encodeQuery({ customer_reference: reference, warehouse_id: 1 })
  expect(encoded.length).toBeGreaterThan(600)
  expect(new URLSearchParams(safeSearch('/orders', encoded)).get('customer_reference')).toBe(
    reference,
  )
})
it('只恢复允许的查询值，拒绝非法枚举、资源 ID 与额外导航字段', () => {
  const result = safeSearch(
    '/imports',
    '?warehouse_id=0&status=unknown&attention=true&redirect=https%3A%2F%2Fexample.com&item_id=3',
  )
  const query = new URLSearchParams(result)
  expect([...query.keys()].sort()).toEqual(['attention', 'item_id'])
  expect(query.get('item_id')).toBe('3')
  expect(safeSearch('/orders', '?source_type=unexpected&created_by=-1')).toBe('')
})
