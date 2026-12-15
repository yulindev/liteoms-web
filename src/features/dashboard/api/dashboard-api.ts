import { HttpError, requestJson } from '../../../shared/api/http-client'
import { record, integer, id } from '../../../shared/api/validation'

/** 工作台 DTO 只包含安全摘要，不含收件信息；所有数量使用整数。 */
export interface PendingOrder {
  id: number
  number: string
  warehouse: string
  source: string
  remaining: number
  shipped: number
  created_at: string
}
export interface ImportException {
  id: number
  number: string
  store: string
  status: string
  code: string
  category: string
  message: string
  created_at: string
}
export interface WarehouseSummary {
  id: number
  name: string
  status: string
  records: number
  on_hand: number
  reserved: number
  available: number
}
export interface Overview {
  generated_at: string
  timezone: string
  today_from: string
  today_to: string
  orders?: { scope: string; today: number; first: number; continue: number; items: PendingOrder[] }
  imports?: { blocked: number; failed: number; items: ImportException[] }
  inventory?: {
    records: number
    on_hand: number
    reserved: number
    available: number
    total: number
    page: number
    page_size: number
    items: WarehouseSummary[]
  }
}
/** 按字段类型校验响应，避免将错误正文转换为业务零值。 */
function fields(value: unknown, numbers: string[], texts: string[]) {
  return (
    record(value) &&
    numbers.every((key) => integer(value[key]) && Number(value[key]) >= 0) &&
    texts.every((key) => typeof value[key] === 'string')
  )
}
function valid(value: unknown): value is Overview {
  if (
    !record(value) ||
    !fields(value, [], ['generated_at', 'timezone', 'today_from', 'today_to'])
  ) {
    return false
  }
  const { orders, imports, inventory } = value
  return (
    (orders === undefined ||
      (fields(orders, ['today', 'first', 'continue'], ['scope']) &&
        record(orders) &&
        Array.isArray(orders.items) &&
        orders.items.every(
          (row) =>
            record(row) &&
            id(row.id) &&
            fields(row, ['remaining', 'shipped'], ['number', 'warehouse', 'source', 'created_at']),
        ))) &&
    (imports === undefined ||
      (fields(imports, ['blocked', 'failed'], []) &&
        record(imports) &&
        Array.isArray(imports.items) &&
        imports.items.every(
          (row) =>
            record(row) &&
            id(row.id) &&
            fields(
              row,
              [],
              ['number', 'store', 'status', 'code', 'category', 'message', 'created_at'],
            ),
        ))) &&
    (inventory === undefined ||
      (fields(
        inventory,
        ['records', 'on_hand', 'reserved', 'available', 'total', 'page', 'page_size'],
        [],
      ) &&
        record(inventory) &&
        Array.isArray(inventory.items) &&
        inventory.items.every(
          (row) =>
            record(row) &&
            id(row.id) &&
            fields(row, ['records', 'on_hand', 'reserved', 'available'], ['name', 'status']),
        )))
  )
}
/** 工作台分页仅作用于仓库列表，其余区块保持完整筛选范围。 */
export async function getOverview(
  warehouse: number | undefined,
  page: number,
  signal: AbortSignal,
): Promise<Overview> {
  const query = new URLSearchParams({ page: String(page), page_size: '5' })
  if (warehouse) {
    query.set('warehouse_id', String(warehouse))
  }
  const value = await requestJson('/dashboard/overview', { query, signal, requiresSession: true })
  if (!valid(value)) {
    throw new HttpError('invalid-response')
  }
  return value
}
