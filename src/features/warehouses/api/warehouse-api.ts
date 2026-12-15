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
/** 仓库查询条件；空关键词和状态不发送。 */
export interface WarehouseQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: 'active' | 'inactive'
}
/** 分页读取仓库，筛选发生在服务端而非当前页。 */
export async function listWarehouses(
  input: WarehouseQuery = { page: 1, pageSize: 100 },
  signal?: AbortSignal,
  lookup = false,
) {
  const query = new URLSearchParams({ page: String(input.page), page_size: String(input.pageSize) })
  if (input.keyword?.trim()) {
    query.set('keyword', input.keyword.trim())
  }
  if (input.status) {
    query.set('status', input.status)
  }
  return parsePage(
    await requestJson(lookup ? '/lookups/warehouses' : '/warehouses', {
      query,
      signal,
      requiresSession: true,
    }),
    isWarehouse,
  )
}
/** 按 ID 回显已选仓库；停用状态允许读取，写入时仍由业务接口校验。 */
export async function getWarehouseOption(
  warehouseId: number,
  signal: AbortSignal,
): Promise<Warehouse> {
  const result = await requestJson(`/lookups/warehouses/${warehouseId}`, {
    signal,
    requiresSession: true,
  })
  if (!isWarehouse(result)) {
    throw new HttpError('invalid-response')
  }
  return result
}
/** 选择器加载全部仓库，逐页读取，不静默截断为前一百条。 */
export async function warehouseOptions(signal: AbortSignal) {
  const items: Warehouse[] = []
  for (let page = 1; ; page++) {
    const result = await listWarehouses({ page, pageSize: 100 }, signal, true)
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
