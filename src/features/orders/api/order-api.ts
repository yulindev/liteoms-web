import type { Dayjs } from 'dayjs'

import { HttpError, requestJson } from '../../../shared/api/http-client'
import { id, integer, record, parsePage } from '../../../shared/api/validation'

/** 收货快照字段；当前版本创建后不可直接修改。 */
export interface Recipient {
  name: string
  phone: string
  province: string
  city: string
  district: string
  address_line: string
  postal_code: string
}
/** 生命周期与进度分别表达，混合完成不能误标为全部发货。 */
export type Lifecycle = 'open' | 'closed'
export type Progress = 'none' | 'partial' | 'full'
export type Outcome = 'open' | 'fulfilled' | 'cancelled' | 'mixed'
/** 订单摘要不包含电话和地址，各金额单位为整数分。 */
export interface Order {
  id: number
  order_no: string
  source_type: 'manual' | 'channel'
  warehouse_id: number
  warehouse_name: string
  created_by: number | null
  customer_reference: string
  remark: string
  currency: 'CNY'
  total_amount: number
  lifecycle: Lifecycle
  version: number
  created_at: string
  closed_at: string | null
  ordered_quantity: number
  remaining_quantity: number
  cancelled_quantity: number
  shipped_quantity: number
  cancelled_amount: number
  shipped_amount: number
  remaining_amount: number
  fulfillment_progress: Progress
  cancellation_progress: Progress
  outcome: Outcome
}
/** 订单明细为历史商品与价格快照，数量从预留汇总。 */
export interface OrderItem {
  id: number
  sku_id: number
  product_name: string
  sku_name: string
  sku_code: string
  price: number
  quantity: number
  remaining_reserved: number
  released_quantity: number
  consumed_quantity: number
}
/** 单据事实只读，关联具体订单明细与预留。 */
export interface DocumentLine {
  order_item_id: number
  reservation_id: number
  quantity: number
  sku_code: string
  sku_name: string
}
export interface Document {
  id: number
  number: string
  kind: 'cancel' | 'ship'
  order_id: number
  operator_id: number
  reason: string
  reason_code: string
  reason_label_snapshot: string
  carrier_name: string
  tracking_no: string
  remark: string
  created_at: string
  items: DocumentLine[]
}
/** 事件明确区分人工和系统执行，不伪装为管理员。 */
export interface OrderEvent {
  id: number
  type: string
  actor_type: 'user' | 'system'
  actor_key: string
  operator_id: number | null
  reason: string
  reason_code: string
  reason_label_snapshot: string
  request_id: string
  shipment_id: number | null
  cancellation_id: number | null
  created_at: string
}
export interface OrderDetail extends Order {
  recipient: Recipient
  items: OrderItem[]
  shipments: Document[]
  cancellations: Document[]
  events: OrderEvent[]
}
/** 创建与履约使用独立输入，不兼容旧整单正文。 */
export interface CreateOrderInput {
  request_id: string
  warehouse_id: number
  customer_reference: string
  remark: string
  recipient: Recipient
  items: { sku_id: number; quantity: number }[]
}
export interface FulfillmentInput {
  reason_code?: string
  request_id: string
  expected_order_version: number
  items: { order_item_id: number; quantity: number }[]
  reason: string
  carrier_name: string
  tracking_no: string
  remark: string
}
export type OrderWrite =
  | { kind: 'create'; body: CreateOrderInput }
  | { kind: 'cancel' | 'ship'; orderId: number; body: FulfillmentInput }
export interface MutationResult {
  order: Order
  document: Document | null
}
/** 查询状态保留原生时间区间，仅请求适配器将其拆分为接口端点。 */
export interface OrderQuery {
  work_view?: 'first' | 'continue' | 'pending'
  page: number
  pageSize: number
  lifecycle?: Lifecycle
  source_type?: 'manual' | 'channel'
  order_no?: string
  warehouse_id?: number
  store_id?: number
  created_by?: number
  customer_reference?: string
  created_range?: [Dayjs, Dayjs] | null
}
export interface Reservation {
  id: number
  order_id: number
  order_no: string
  order_item_id: number
  quantity: number
  released_quantity: number
  consumed_quantity: number
  remaining_quantity: number
}

/** 时间及可空资源标识在 API 边界校验。 */
const date = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value))
const nullableId = (value: unknown): value is number | null => value === null || id(value)
const progress = (value: unknown): value is Progress =>
  value === 'none' || value === 'partial' || value === 'full'
/** 收货快照只接受字符串字段。 */
export function isRecipient(value: unknown): value is Recipient {
  return (
    record(value) &&
    ['name', 'phone', 'province', 'city', 'district', 'address_line', 'postal_code'].every(
      (key) => typeof value[key] === 'string',
    )
  )
}
/** 摘要检查数量与金额守恒，不将未知 JSON 直接断言为业务对象。 */
export function isOrder(value: unknown): value is Order {
  if (
    !record(value) ||
    !id(value.id) ||
    !id(value.warehouse_id) ||
    !nullableId(value.created_by) ||
    !['manual', 'channel'].includes(String(value.source_type)) ||
    typeof value.order_no !== 'string' ||
    typeof value.warehouse_name !== 'string' ||
    typeof value.customer_reference !== 'string' ||
    typeof value.remark !== 'string' ||
    value.currency !== 'CNY' ||
    !integer(value.total_amount) ||
    !integer(value.version) ||
    !date(value.created_at) ||
    !(value.closed_at === null || date(value.closed_at)) ||
    (value.lifecycle !== 'open' && value.lifecycle !== 'closed')
  ) {
    return false
  }
  if (
    !integer(value.ordered_quantity) ||
    !integer(value.remaining_quantity) ||
    !integer(value.cancelled_quantity) ||
    !integer(value.shipped_quantity) ||
    !integer(value.cancelled_amount) ||
    !integer(value.shipped_amount) ||
    !integer(value.remaining_amount) ||
    !progress(value.fulfillment_progress) ||
    !progress(value.cancellation_progress) ||
    !['open', 'fulfilled', 'cancelled', 'mixed'].includes(String(value.outcome))
  ) {
    return false
  }
  return (
    value.ordered_quantity ===
      value.remaining_quantity + value.cancelled_quantity + value.shipped_quantity &&
    value.total_amount === value.remaining_amount + value.cancelled_amount + value.shipped_amount &&
    (value.source_type === 'channel' ? value.created_by === null : id(value.created_by)) &&
    (value.lifecycle === 'open'
      ? value.remaining_quantity > 0 && value.closed_at === null
      : value.remaining_quantity === 0 && value.closed_at !== null)
  )
}
/** 明细校验所有数量和历史价格。 */
function isItem(value: unknown): value is OrderItem {
  return (
    record(value) &&
    id(value.id) &&
    id(value.sku_id) &&
    typeof value.product_name === 'string' &&
    typeof value.sku_name === 'string' &&
    typeof value.sku_code === 'string' &&
    integer(value.price) &&
    id(value.quantity) &&
    integer(value.remaining_reserved) &&
    integer(value.released_quantity) &&
    integer(value.consumed_quantity) &&
    value.quantity === value.remaining_reserved + value.released_quantity + value.consumed_quantity
  )
}
/** 单据内容固定，不能以订单摘要替代成功单据。 */
function isDocument(value: unknown): value is Document {
  return (
    record(value) &&
    id(value.id) &&
    id(value.order_id) &&
    id(value.operator_id) &&
    (value.kind === 'ship' || value.kind === 'cancel') &&
    [
      'number',
      'reason',
      'reason_code',
      'reason_label_snapshot',
      'carrier_name',
      'tracking_no',
      'remark',
    ].every((key) => typeof value[key] === 'string') &&
    date(value.created_at) &&
    Array.isArray(value.items) &&
    value.items.every(
      (line: unknown) =>
        record(line) &&
        id(line.order_item_id) &&
        id(line.reservation_id) &&
        id(line.quantity) &&
        typeof line.sku_code === 'string' &&
        typeof line.sku_name === 'string',
    )
  )
}
/** 事件身份和关联都必须符合契约。 */
function isEvent(value: unknown): value is OrderEvent {
  return (
    record(value) &&
    id(value.id) &&
    typeof value.type === 'string' &&
    (value.actor_type === 'user' || value.actor_type === 'system') &&
    typeof value.actor_key === 'string' &&
    nullableId(value.operator_id) &&
    nullableId(value.shipment_id) &&
    nullableId(value.cancellation_id) &&
    typeof value.reason === 'string' &&
    typeof value.reason_code === 'string' &&
    typeof value.reason_label_snapshot === 'string' &&
    typeof value.request_id === 'string' &&
    date(value.created_at)
  )
}
/** 查询受当前账号权限约束的订单。 */
export async function listOrders(query: OrderQuery, signal: AbortSignal) {
  const params = new URLSearchParams({
    page: String(query.page),
    page_size: String(query.pageSize),
  })
  for (const key of [
    'work_view',
    'lifecycle',
    'source_type',
    'order_no',
    'warehouse_id',
    'store_id',
    'created_by',
    'customer_reference',
  ] as const) {
    if (query[key] !== undefined && query[key] !== '') {
      params.set(key, String(query[key]))
    }
  }
  // 查询草稿保留原生 RangePicker 区间，仅构造 HTTP 入参时拆分起止时间。
  if (query.created_range) {
    params.set('created_from', query.created_range[0].toISOString())
    params.set('created_to', query.created_range[1].toISOString())
  }
  return parsePage(
    await requestJson('/orders', { query: params, signal, requiresSession: true }),
    isOrder,
  )
}
/** 订单详情的最近历史是有限摘要，完整记录可从分页子资源获取。 */
export async function getOrder(orderId: number, signal: AbortSignal): Promise<OrderDetail> {
  const value = await requestJson(`/orders/${orderId}`, { signal, requiresSession: true })
  if (
    !isOrder(value) ||
    !record(value) ||
    !isRecipient(value.recipient) ||
    !Array.isArray(value.items) ||
    !value.items.every(isItem) ||
    !Array.isArray(value.events) ||
    !value.events.every(isEvent) ||
    !Array.isArray(value.shipments) ||
    !value.shipments.every(isDocument) ||
    !Array.isArray(value.cancellations) ||
    !value.cancellations.every(isDocument)
  ) {
    throw new HttpError('invalid-response')
  }
  return {
    ...value,
    recipient: value.recipient,
    items: value.items,
    events: value.events,
    shipments: value.shipments,
    cancellations: value.cancellations,
  }
}
/** 操作返回原单据和首次完成时的订单进度。 */
export async function writeOrder(input: OrderWrite): Promise<MutationResult> {
  const path: `/${string}` =
    input.kind === 'create'
      ? '/orders'
      : `/orders/${input.orderId}/${input.kind === 'cancel' ? 'cancellations' : 'shipments'}`
  const value = await requestJson(path, { method: 'POST', json: input.body, requiresSession: true })
  if (
    !record(value) ||
    !isOrder(value.order) ||
    !(value.document === null || isDocument(value.document))
  ) {
    throw new HttpError('invalid-response')
  }
  return { order: value.order, document: value.document }
}
/** 查询取消或发货历史。 */
export async function listDocuments(
  orderId: number,
  kind: 'cancel' | 'ship',
  page: number,
  pageSize: number,
  signal: AbortSignal,
) {
  return parsePage(
    await requestJson(`/orders/${orderId}/${kind === 'ship' ? 'shipments' : 'cancellations'}`, {
      query: new URLSearchParams({ page: String(page), page_size: String(pageSize) }),
      signal,
      requiresSession: true,
    }),
    isDocument,
  )
}
/** 读取关联单据，后端根据所属订单再次鉴权。 */
export async function getDocument(
  documentId: number,
  kind: 'cancel' | 'ship',
  signal: AbortSignal,
) {
  const value = await requestJson(
    `/${kind === 'ship' ? 'shipments' : 'cancellations'}/${documentId}`,
    { signal, requiresSession: true },
  )
  if (!isDocument(value)) {
    throw new HttpError('invalid-response')
  }
  return value
}
/** 完整时间线分页。 */
export async function listOrderEvents(
  orderId: number,
  page: number,
  pageSize: number,
  signal: AbortSignal,
) {
  return parsePage(
    await requestJson(`/orders/${orderId}/events`, {
      query: new URLSearchParams({ page: String(page), page_size: String(pageSize) }),
      signal,
      requiresSession: true,
    }),
    isEvent,
  )
}
/** 库存占用查询仍按订单访问范围过滤。 */
export async function listReservations(
  inventoryId: number,
  page: number,
  pageSize: number,
  signal: AbortSignal,
) {
  return parsePage(
    await requestJson(`/inventory/${inventoryId}/reservations`, {
      query: new URLSearchParams({ page: String(page), page_size: String(pageSize) }),
      signal,
      requiresSession: true,
    }),
    (value: unknown): value is Reservation =>
      record(value) &&
      id(value.id) &&
      id(value.order_id) &&
      id(value.order_item_id) &&
      typeof value.order_no === 'string' &&
      id(value.quantity) &&
      integer(value.released_quantity) &&
      integer(value.consumed_quantity) &&
      integer(value.remaining_quantity) &&
      value.quantity ===
        value.released_quantity + value.consumed_quantity + value.remaining_quantity,
  )
}
/** 读取当前新协议的原请求；不兼容旧整单草稿。 */
export function parsePendingOrder(value: unknown): OrderWrite | undefined {
  if (
    !record(value) ||
    !record(value.body) ||
    typeof value.body.request_id !== 'string' ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(value.body.request_id) ||
    !Array.isArray(value.body.items) ||
    value.body.items.length < 1 ||
    value.body.items.length > 50
  ) {
    return
  }
  if (
    value.kind === 'create' &&
    id(value.body.warehouse_id) &&
    typeof value.body.customer_reference === 'string' &&
    typeof value.body.remark === 'string' &&
    isRecipient(value.body.recipient)
  ) {
    const items: CreateOrderInput['items'] = []
    for (const item of value.body.items) {
      if (!record(item) || !id(item.sku_id) || !id(item.quantity) || item.quantity > 100000) {
        return
      }
      items.push({ sku_id: item.sku_id, quantity: item.quantity })
    }
    return {
      kind: 'create',
      body: {
        request_id: value.body.request_id,
        warehouse_id: value.body.warehouse_id,
        customer_reference: value.body.customer_reference,
        remark: value.body.remark,
        recipient: value.body.recipient,
        items,
      },
    }
  }
  if (
    value.kind === 'cancel' &&
    (typeof value.body.reason_code !== 'string' ||
      !/^[a-z][a-z0-9_]{0,63}$/.test(value.body.reason_code))
  ) {
    return
  }
  if (
    value.kind === 'ship' &&
    !(value.body.reason_code === undefined || value.body.reason_code === '')
  ) {
    return
  }
  if (
    (value.kind === 'cancel' || value.kind === 'ship') &&
    id(value.orderId) &&
    integer(value.body.expected_order_version) &&
    typeof value.body.reason === 'string' &&
    typeof value.body.carrier_name === 'string' &&
    typeof value.body.tracking_no === 'string' &&
    typeof value.body.remark === 'string'
  ) {
    const items: FulfillmentInput['items'] = []
    for (const item of value.body.items) {
      if (
        !record(item) ||
        !id(item.order_item_id) ||
        !id(item.quantity) ||
        item.quantity > 100000
      ) {
        return
      }
      items.push({ order_item_id: item.order_item_id, quantity: item.quantity })
    }
    return {
      kind: value.kind,
      orderId: value.orderId,
      body: {
        request_id: value.body.request_id,
        expected_order_version: value.body.expected_order_version,
        reason: value.body.reason,
        ...(typeof value.body.reason_code === 'string'
          ? { reason_code: value.body.reason_code }
          : {}),
        carrier_name: value.body.carrier_name,
        tracking_no: value.body.tracking_no,
        remark: value.body.remark,
        items,
      },
    }
  }
}
/** 恢复函数只读取，不自动发送。 */
export function readPendingOrder(key: string): OrderWrite | undefined {
  try {
    return parsePendingOrder(JSON.parse(sessionStorage.getItem(key) ?? 'null'))
  } catch {
    return
  }
}
