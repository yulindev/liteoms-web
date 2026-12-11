import { HttpError, requestJson } from '../../../shared/api/http-client'

/** 商品可使用的状态。 */
export type ProductStatus = 'draft' | 'active' | 'inactive'

/** 商品和默认 SKU 的展示字段，price 单位为分。 */
export interface Product {
  id: number
  product_code: string
  name: string
  description: string
  status: ProductStatus
  sku_code: string
  price: number
}

/** 创建或编辑商品的字段，price 单位为分。 */
export type ProductInput = Pick<
  Product,
  'product_code' | 'name' | 'description' | 'sku_code' | 'price'
>

/** 从接口响应中确认商品字段和安全整数。 */
function isProduct(value: unknown): value is Product {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const p = value as Record<string, unknown>
  return (
    typeof p.id === 'number' &&
    Number.isSafeInteger(p.id) &&
    p.id > 0 &&
    typeof p.product_code === 'string' &&
    typeof p.name === 'string' &&
    typeof p.description === 'string' &&
    (p.status === 'draft' || p.status === 'active' || p.status === 'inactive') &&
    typeof p.sku_code === 'string' &&
    typeof p.price === 'number' &&
    Number.isSafeInteger(p.price) &&
    p.price >= 0 &&
    p.price <= 100000000000
  )
}

/** 按名称、状态和页码查询商品，支持取消旧请求。 */
export async function listProducts(
  page: number,
  pageSize: number,
  name: string,
  status: string,
  signal: AbortSignal,
) {
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    name,
    status,
  })
  const result = await requestJson('/products', { query, signal, requiresSession: true })
  if (
    typeof result !== 'object' ||
    result === null ||
    !('items' in result) ||
    !Array.isArray(result.items) ||
    !result.items.every(isProduct) ||
    !('total' in result) ||
    typeof result.total !== 'number' ||
    !Number.isSafeInteger(result.total) ||
    result.total < 0
  ) {
    throw new HttpError('invalid-response')
  }
  return { items: result.items, total: result.total }
}

/** 创建草稿商品和默认 SKU。 */
export async function createProduct(input: ProductInput) {
  await requestJson('/products', { method: 'POST', json: input, requiresSession: true })
}

/** 编辑商品与默认 SKU 价格。 */
export async function updateProduct(id: number, input: ProductInput) {
  await requestJson(`/products/${id}`, { method: 'PUT', json: input, requiresSession: true })
}

/** 更新商品状态。 */
export async function setProductStatus(id: number, status: ProductStatus) {
  await requestJson(`/products/${id}/status`, {
    method: 'PUT',
    json: { status },
    requiresSession: true,
  })
}
