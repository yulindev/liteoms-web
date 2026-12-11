import { requestJson, HttpError } from '../../../shared/api/http-client'
import { record, id, parsePage } from '../../../shared/api/validation'

/** 仓库公共表示；默认仓库仅作为页面初始选择。 */
export interface Warehouse {
  id: number
  code: string
  name: string
  status: 'active' | 'inactive'
  is_default: boolean
}
/** 仓库编辑字段，状态和默认设置由独立接口维护。 */
export interface WarehouseInput {
  code: string
  name: string
}
/** 校验仓库响应。 */
function isWarehouse(value: unknown): value is Warehouse {
  return (
    record(value) &&
    id(value.id) &&
    typeof value.code === 'string' &&
    typeof value.name === 'string' &&
    (value.status === 'active' || value.status === 'inactive') &&
    typeof value.is_default === 'boolean'
  )
}
/** 分页读取仓库。 */
export async function listWarehouses(page = 1, pageSize = 100, signal?: AbortSignal) {
  return parsePage(
    await requestJson('/warehouses', {
      query: new URLSearchParams({ page: String(page), page_size: String(pageSize) }),
      signal,
      requiresSession: true,
    }),
    isWarehouse,
  )
}
/** 选择器加载全部仓库，逐页读取，不静默截断为前一百条。 */
export async function warehouseOptions(signal: AbortSignal) {
  const items: Warehouse[] = []
  for (let page = 1; ; page++) {
    const result = await listWarehouses(page, 100, signal)
    items.push(...result.items)
    if (items.length >= result.total || result.items.length === 0) {
      return items
    }
  }
}
/** 保存仓库，创建后不允许变更编码。 */
export async function saveWarehouse(input: WarehouseInput, warehouseId?: number) {
  const value = await requestJson(warehouseId ? `/warehouses/${warehouseId}` : '/warehouses', {
    method: warehouseId ? 'PUT' : 'POST',
    json: input,
    requiresSession: true,
  })
  if (!record(value) || !id(value.id)) {
    throw new HttpError('invalid-response')
  }
}
/** 替换仓库状态；默认仓库的停用限制由后端校验。 */
export async function setWarehouseStatus(warehouse: Warehouse) {
  await requestJson(`/warehouses/${warehouse.id}/status`, {
    method: 'PUT',
    json: { status: warehouse.status === 'active' ? 'inactive' : 'active' },
    requiresSession: true,
  })
}
/** 设置唯一默认仓库。 */
export async function setDefaultWarehouse(warehouseId: number) {
  await requestJson(`/warehouses/${warehouseId}/default`, { method: 'PUT', requiresSession: true })
}
