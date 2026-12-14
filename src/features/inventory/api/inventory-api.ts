import { HttpError, requestJson } from '../../../shared/api/http-client'

/** 单 SKU 库存，各数量单位为件。 */
export interface Stock {
  id: number
  warehouse_id: number
  warehouse_name: string
  sku_name: string
  price: number
  sku_id: number
  sku_code: string
  product_name: string
  on_hand: number
  reserved: number
  available: number
  version: number
}
/** 库存流水，时间由服务端使用 UTC 返回。 */
export interface Movement {
  id: number
  type: 'receipt' | 'adjustment' | 'shipment'
  quantity_change: number
  before_on_hand: number
  after_on_hand: number
  operator_id: number
  reason: string
  reason_code: string
  reason_label_snapshot: string
  created_at: string
}
/** 查询参数由页面统一保存。 */
export interface InventoryQuery {
  page: number
  pageSize: number
  name?: string
  sku_code?: string
  warehouse_id?: number
}
/** 可重试的库存请求；一个操作重试时复用完整内容。 */
export interface InventoryWrite {
  inventoryId: number
  kind: 'receipts' | 'adjustments'
  request_id: string
  quantity?: number
  target_on_hand?: number
  version?: number
  reason_code?: string
  reason: string
}
/** 服务端分页结果。 */
export interface Page<T> {
  items: T[]
  total: number
}

/** 对外部 JSON 对象做基础收窄。 */
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
/** 校验所有返回数量处于 JS 安全整数范围。 */
function integer(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value)
}
/** 校验库存字段及派生量。 */
function isStock(value: unknown): value is Stock {
  return (
    record(value) &&
    integer(value.id) &&
    value.id > 0 &&
    integer(value.warehouse_id) &&
    value.warehouse_id > 0 &&
    typeof value.warehouse_name === 'string' &&
    typeof value.sku_name === 'string' &&
    integer(value.price) &&
    value.price >= 0 &&
    value.price <= 100000000000 &&
    integer(value.sku_id) &&
    value.sku_id > 0 &&
    typeof value.sku_code === 'string' &&
    typeof value.product_name === 'string' &&
    integer(value.on_hand) &&
    integer(value.reserved) &&
    integer(value.available) &&
    integer(value.version) &&
    value.on_hand <= 1000000 &&
    value.on_hand >= value.reserved &&
    value.reserved >= 0 &&
    value.version >= 0 &&
    value.available === value.on_hand - value.reserved
  )
}
/** 校验流水字段。 */
function isMovement(value: unknown): value is Movement {
  return (
    record(value) &&
    integer(value.id) &&
    value.id > 0 &&
    (value.type === 'receipt' || value.type === 'adjustment' || value.type === 'shipment') &&
    integer(value.quantity_change) &&
    integer(value.before_on_hand) &&
    integer(value.after_on_hand) &&
    integer(value.operator_id) &&
    typeof value.reason === 'string' &&
    typeof value.reason_code === 'string' &&
    typeof value.reason_label_snapshot === 'string' &&
    typeof value.created_at === 'string' &&
    Number.isFinite(Date.parse(value.created_at))
  )
}
/** 校验分页结果。 */
function page<T>(value: unknown, guard: (item: unknown) => item is T): Page<T> {
  if (
    !record(value) ||
    !Array.isArray(value.items) ||
    !value.items.every(guard) ||
    !integer(value.total) ||
    value.total < 0
  ) {
    throw new HttpError('invalid-response')
  }
  return { items: value.items, total: value.total }
}
/** 查询库存；支持取消过期请求。 */
export async function listInventory(query: InventoryQuery, signal: AbortSignal, lookup = false) {
  const params = new URLSearchParams({
    page: String(query.page),
    page_size: String(query.pageSize),
  })
  if (query.warehouse_id) {
    params.set('warehouse_id', String(query.warehouse_id))
  }
  if (query.name) {
    params.set('name', query.name)
  }
  if (query.sku_code) {
    params.set('sku_code', query.sku_code)
  }
  return page(
    await requestJson(lookup ? '/lookups/inventory' : '/inventory', {
      query: params,
      signal,
      requiresSession: true,
    }),
    isStock,
  )
}
/** 查询指定 SKU 的变动流水。 */
export async function listMovements(
  inventoryId: number,
  query: InventoryQuery,
  signal: AbortSignal,
) {
  return page(
    await requestJson(`/inventory/${inventoryId}/movements`, {
      query: new URLSearchParams({ page: String(query.page), page_size: String(query.pageSize) }),
      signal,
      requiresSession: true,
    }),
    isMovement,
  )
}
/** 提交或使用相同完整内容重试库存写入。 */
export async function writeInventory(input: InventoryWrite) {
  const { inventoryId, kind, ...body } = input
  const result = await requestJson(`/inventory/${inventoryId}/${kind}`, {
    method: 'POST',
    json: body,
    requiresSession: true,
  })
  if (
    !record(result) ||
    !integer(result.inventory_id) ||
    !integer(result.on_hand) ||
    !integer(result.reserved) ||
    !integer(result.version) ||
    typeof result.changed !== 'boolean'
  ) {
    throw new HttpError('invalid-response')
  }
  return result
}

/** 显式建立仓库与 SKU 的零库存，重复调用返回原记录。 */
export async function admitInventory(warehouseId: number, skuId: number) {
  await requestJson('/inventory', {
    method: 'POST',
    json: { warehouse_id: warehouseId, sku_id: skuId },
    requiresSession: true,
  })
}
