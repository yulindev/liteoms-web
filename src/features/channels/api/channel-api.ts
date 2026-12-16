import { HttpError, requestJson } from '../../../shared/api/http-client'
import { id, integer, record, parsePage } from '../../../shared/api/validation'
import { isRecipient } from '../../orders/api/order-api'
import type { Recipient } from '../../orders/api/order-api'

/** 店铺配置与乐观锁版本，模拟渠道类型固定 mock。 */
export interface Store {
  id: number
  code: string
  name: string
  channel_type: 'mock'
  status: 'active' | 'inactive'
  warehouse_id: number
  warehouse_name: string
  version: number
}
export interface StoreInput {
  code: string
  name: string
  status: 'active' | 'inactive'
  warehouse_id: number
  expected_version?: number
}
export interface Mapping {
  id: number
  store_id: number
  external_sku_code: string
  sku_id: number
  sku_code: string
  sku_name: string
  version: number
}
export interface MappingInput {
  external_sku_code: string
  sku_id: number
  expected_version?: number
}
/** 不可变解析包含内部订单计划和映射依据，不等同于原始外部订单。 */
export interface Resolution {
  id: number
  external_order_id: number
  version: number
  warehouse_id: number
  store_version: number
  plan: {
    source: 'channel'
    warehouse_id: number
    customer_reference: string
    remark: string
    recipient: Recipient
    items: { sku_id: number; quantity: number; price: number }[]
  }
  mappings: {
    external_sku_code: string
    mapping_id: number
    mapping_version: number
    sku_id: number
  }[]
  actor_key: string
  reason: string
  created_at: string
}
export interface ResolutionPreview {
  current_resolution_id: number | null
  resolution: Resolution
  preview_hash: string
}
export interface ExternalDetail {
  id: number
  store_id: number
  external_order_no: string
  order_id: number | null
  raw_payload: unknown
  normalized_payload: unknown
  current_resolution: Resolution | null
  created_at: string
}
/** 外部对象在 API 边界收窄。 */
function isStore(value: unknown): value is Store {
  return (
    record(value) &&
    id(value.id) &&
    typeof value.code === 'string' &&
    typeof value.name === 'string' &&
    value.channel_type === 'mock' &&
    (value.status === 'active' || value.status === 'inactive') &&
    id(value.warehouse_id) &&
    typeof value.warehouse_name === 'string' &&
    integer(value.version)
  )
}
function isMapping(value: unknown): value is Mapping {
  return (
    record(value) &&
    id(value.id) &&
    id(value.store_id) &&
    id(value.sku_id) &&
    typeof value.external_sku_code === 'string' &&
    typeof value.sku_code === 'string' &&
    typeof value.sku_name === 'string' &&
    integer(value.version)
  )
}
/** 预览尚未落表时 ID 为零，完整读取时由服务补充持久化 ID 与 UTC 时间。 */
export function isResolution(value: unknown): value is Resolution {
  if (!record(value)) {
    return false
  }
  const plan = value.plan
  if (
    !integer(value.id) ||
    !id(value.external_order_id) ||
    !id(value.version) ||
    !id(value.warehouse_id) ||
    !integer(value.store_version) ||
    !record(plan) ||
    plan.source !== 'channel' ||
    !id(plan.warehouse_id) ||
    typeof plan.customer_reference !== 'string' ||
    typeof plan.remark !== 'string' ||
    !isRecipient(plan.recipient)
  ) {
    return false
  }
  return (
    Array.isArray(plan.items) &&
    plan.items.every(
      (line: unknown) =>
        record(line) && id(line.sku_id) && id(line.quantity) && integer(line.price),
    ) &&
    Array.isArray(value.mappings) &&
    value.mappings.every(
      (line: unknown) =>
        record(line) &&
        typeof line.external_sku_code === 'string' &&
        id(line.mapping_id) &&
        integer(line.mapping_version) &&
        id(line.sku_id),
    ) &&
    typeof value.actor_key === 'string' &&
    typeof value.reason === 'string' &&
    typeof value.created_at === 'string'
  )
}
/** 店铺列表按渠道读取能力授权。 */
export async function listStores(
  page: number,
  pageSize: number,
  keyword: string,
  signal: AbortSignal,
  lookup = false,
) {
  return parsePage(
    await requestJson(lookup ? '/lookups/channel-stores' : '/channel-stores', {
      query: new URLSearchParams({ page: String(page), page_size: String(pageSize), keyword }),
      signal,
      requiresSession: true,
    }),
    isStore,
  )
}
/** 选择器逐页读取，避免只显示前一百个店铺。 */
export async function storeOptions(signal: AbortSignal) {
  const items: Store[] = []
  for (let page = 1; ; page++) {
    const result = await listStores(page, 100, '', signal, true)
    items.push(...result.items)
    if (items.length >= result.total || result.items.length === 0) {
      return items
    }
  }
}
/** 保存完整配置，后端检查版本和不可变编码。 */
export async function saveStore(input: StoreInput, storeId?: number) {
  const value = await requestJson(storeId ? `/channel-stores/${storeId}` : '/channel-stores', {
    method: storeId ? 'PUT' : 'POST',
    json: input,
    requiresSession: true,
  })
  if (!record(value) || !id(value.id)) {
    throw new HttpError('invalid-response')
  }
}
/** 映射查询按店铺隔离，保留外部与内部两类编码。 */
export async function listMappings(
  storeId: number,
  page: number,
  pageSize: number,
  keyword: string,
  signal: AbortSignal,
) {
  return parsePage(
    await requestJson(`/channel-stores/${storeId}/sku-mappings`, {
      query: new URLSearchParams({ page: String(page), page_size: String(pageSize), keyword }),
      signal,
      requiresSession: true,
    }),
    isMapping,
  )
}
/** 映射更新不会自动改变已保存的订单解析。 */
export async function saveMapping(storeId: number, input: MappingInput, mappingId?: number) {
  const value = await requestJson(
    `/channel-stores/${storeId}/sku-mappings${mappingId ? `/${mappingId}` : ''}`,
    { method: mappingId ? 'PUT' : 'POST', json: input, requiresSession: true },
  )
  if (!record(value) || !id(value.id)) {
    throw new HttpError('invalid-response')
  }
}
/** 预览只读取，确认时必须回传指纹防止预览期间配置变化。 */
export async function getResolutionPreview(
  externalId: number,
  signal: AbortSignal,
): Promise<ResolutionPreview> {
  const value = await requestJson(`/external-orders/${externalId}/resolution-preview`, {
    signal,
    requiresSession: true,
  })
  if (
    !record(value) ||
    !(value.current_resolution_id === null || id(value.current_resolution_id)) ||
    !isResolution(value.resolution) ||
    typeof value.preview_hash !== 'string' ||
    !/^[a-f0-9]{64}$/.test(value.preview_hash)
  ) {
    throw new HttpError('invalid-response')
  }
  return {
    current_resolution_id: value.current_resolution_id,
    resolution: value.resolution,
    preview_hash: value.preview_hash,
  }
}
/** 具备渠道读取能力可查看原始事实与内部解析，列表不携带原始收货内容。 */
export async function getExternalOrder(
  externalId: number,
  signal: AbortSignal,
): Promise<ExternalDetail> {
  const value = await requestJson(`/external-orders/${externalId}`, {
    signal,
    requiresSession: true,
  })
  if (
    !record(value) ||
    !id(value.id) ||
    !id(value.store_id) ||
    typeof value.external_order_no !== 'string' ||
    !(value.order_id === null || id(value.order_id)) ||
    !(value.current_resolution === null || isResolution(value.current_resolution)) ||
    typeof value.created_at !== 'string'
  ) {
    throw new HttpError('invalid-response')
  }
  return {
    id: value.id,
    store_id: value.store_id,
    external_order_no: value.external_order_no,
    order_id: value.order_id,
    raw_payload: value.raw_payload,
    normalized_payload: value.normalized_payload,
    current_resolution: value.current_resolution,
    created_at: value.created_at,
  }
}
/** 全部解析版本可分页追溯。 */
export async function listResolutions(
  externalId: number,
  page: number,
  pageSize: number,
  signal: AbortSignal,
) {
  return parsePage(
    await requestJson(`/external-orders/${externalId}/resolutions`, {
      query: new URLSearchParams({ page: String(page), page_size: String(pageSize) }),
      signal,
      requiresSession: true,
    }),
    isResolution,
  )
}
