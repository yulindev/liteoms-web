import { HttpError, requestJson } from '../../../shared/api/http-client'
import { id, integer, record, parsePage } from '../../../shared/api/validation'

/** 全局 SKU，价格使用整数分。 */
export interface SKU {
  id: number
  product_id: number
  product_name: string
  sku_code: string
  name: string
  price: number
  status: 'active' | 'inactive'
}
/** 规格维护的完整表示。 */
export interface SKUInput {
  sku_code: string
  name: string
  price: number
  status: 'active' | 'inactive'
}
/** 检查外部规格响应。 */
function isSKU(value: unknown): value is SKU {
  return (
    record(value) &&
    id(value.id) &&
    id(value.product_id) &&
    typeof value.product_name === 'string' &&
    typeof value.sku_code === 'string' &&
    typeof value.name === 'string' &&
    integer(value.price) &&
    value.price <= 100000000000 &&
    (value.status === 'active' || value.status === 'inactive')
  )
}
/** 按商品或全局关键词分页查询 SKU。 */
export async function listSKUs(
  page: number,
  keyword: string,
  signal: AbortSignal,
  productId?: number,
) {
  return parsePage(
    await requestJson(productId ? `/products/${productId}/skus` : '/lookups/skus', {
      query: new URLSearchParams({ page: String(page), page_size: '20', keyword }),
      signal,
      requiresSession: true,
    }),
    isSKU,
  )
}
/** 保存规格；编号修改由后端拒绝。 */
export async function saveSKU(productId: number, input: SKUInput, skuId?: number) {
  const result = await requestJson(`/products/${productId}/skus${skuId ? `/${skuId}` : ''}`, {
    method: skuId ? 'PUT' : 'POST',
    json: input,
    requiresSession: true,
  })
  if (!record(result) || !id(result.id)) {
    throw new HttpError('invalid-response')
  }
}
