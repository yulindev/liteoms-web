import { requestJson, HttpError } from '../../../shared/api/http-client'
import { id, integer, record, parsePage } from '../../../shared/api/validation'

/** 订单状态首版只开放整单履约。 */
export type OrderStatus = 'pending' | 'cancelled' | 'shipped'
/** 订单摘要；金额以分保存，显示时转换为元。 */
export interface Order { id: number; order_no: string; warehouse_id: number; warehouse_name: string; created_by: number; customer_reference: string; remark: string; currency: string; total_amount: number; status: OrderStatus; version: number; created_at: string }
/** 详情使用订单快照及预留事实，不能用当前商品价格覆盖。 */
export interface OrderItem { id: number; sku_id: number; product_name: string; sku_name: string; sku_code: string; price: number; quantity: number; remaining_reserved: number; released_quantity: number; consumed_quantity: number }
/** 业务审计与已完成发货记录。 */
export interface OrderEvent { id: number; type: string; operator_id: number; reason: string; created_at: string }
export interface Shipment { id: number; operator_id: number; created_at: string }
export interface OrderDetail extends Order { items: OrderItem[]; events: OrderEvent[]; shipments: Shipment[] }
/** 页面保存的原始写请求，恢复后原样重试。 */
export interface OrderWrite { kind: 'create' | 'cancel' | 'ship'; orderId?: number; body: { request_id: string; warehouse_id?: number; items?: { sku_id: number; quantity: number }[]; customer_reference?: string; remark?: string; reason?: string } }
/** 列表条件同时用于分页请求和页面刷新。 */
export interface OrderQuery { page: number; pageSize: number; status?: OrderStatus; order_no?: string; warehouse_id?: number }
/** 校验订单摘要。 */
function isOrder(value: unknown): value is Order { return record(value) && id(value.id) && id(value.warehouse_id) && id(value.created_by) && typeof value.order_no === 'string' && typeof value.warehouse_name === 'string' && typeof value.customer_reference === 'string' && typeof value.remark === 'string' && value.currency === 'CNY' && integer(value.total_amount) && integer(value.version) && (value.status === 'pending' || value.status === 'shipped' || value.status === 'cancelled') && typeof value.created_at === 'string' && Number.isFinite(Date.parse(value.created_at)) }
/** 校验明细及数量守恒。 */
function isItem(value: unknown): value is OrderItem { return record(value) && id(value.id) && id(value.sku_id) && typeof value.product_name === 'string' && typeof value.sku_name === 'string' && typeof value.sku_code === 'string' && integer(value.price) && id(value.quantity) && integer(value.remaining_reserved) && integer(value.released_quantity) && integer(value.consumed_quantity) && value.quantity === value.remaining_reserved + value.released_quantity + value.consumed_quantity }
/** 校验带时间的审计基础字段。 */
function isShipment(value: unknown): value is Shipment { return record(value) && id(value.id) && id(value.operator_id) && typeof value.created_at === 'string' && Number.isFinite(Date.parse(value.created_at)) }
/** 校验订单事件。 */
function isEvent(value: unknown): value is OrderEvent { return isShipment(value) && record(value) && typeof value.type === 'string' && typeof value.reason === 'string' }
/** 查询当前账号可访问的订单。 */
export async function listOrders(query: OrderQuery, signal: AbortSignal) {
  const params = new URLSearchParams({ page: String(query.page), page_size: String(query.pageSize) })
  if (query.status) params.set('status', query.status)
  if (query.order_no) params.set('order_no', query.order_no)
  if (query.warehouse_id) params.set('warehouse_id', String(query.warehouse_id))
  return parsePage(await requestJson('/orders', { query: params, signal, requiresSession: true }), isOrder)
}
/** 读取明细、事件和发货记录，并检查未知响应。 */
export async function getOrder(orderId: number, signal: AbortSignal): Promise<OrderDetail> {
  const value = await requestJson(`/orders/${orderId}`, { signal, requiresSession: true })
  if (!isOrder(value) || !record(value) || !Array.isArray(value.items) || !value.items.every(isItem) || !Array.isArray(value.events) || !value.events.every(isEvent) || !Array.isArray(value.shipments) || !value.shipments.every(isShipment)) throw new HttpError('invalid-response')
  return { ...value, items: value.items, events: value.events, shipments: value.shipments }
}
/** 提交创建、取消或发货，结果未知时必须复用同一 input。 */
export async function writeOrder(input: OrderWrite): Promise<Order> {
  const path: `/${string}` = input.kind === 'create' ? '/orders' : `/orders/${input.orderId}/${input.kind === 'cancel' ? 'cancellations' : 'shipments'}`
  const value = await requestJson(path, { method: 'POST', json: input.body, requiresSession: true })
  if (!isOrder(value)) throw new HttpError('invalid-response')
  return value
}
/** 读取同账号同标签页的未确认订单操作，不自动发送。 */
export function readPendingOrder(key: string): OrderWrite | undefined {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (!record(value) || !record(value.body) || typeof value.body.request_id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value.body.request_id)) return
    if (value.kind === 'cancel' && id(value.orderId) && typeof value.body.reason === 'string') return { kind: 'cancel', orderId: value.orderId, body: { request_id: value.body.request_id, reason: value.body.reason } }
    if (value.kind === 'ship' && id(value.orderId)) return { kind: 'ship', orderId: value.orderId, body: { request_id: value.body.request_id } }
    if (value.kind === 'create' && id(value.body.warehouse_id) && Array.isArray(value.body.items) && value.body.items.length > 0 && value.body.items.length <= 50 && typeof value.body.customer_reference === 'string' && typeof value.body.remark === 'string') {
      const items: { sku_id: number; quantity: number }[] = []
      for (const item of value.body.items) { if (!record(item) || !id(item.sku_id) || !id(item.quantity) || item.quantity > 100000) return; items.push({ sku_id: item.sku_id, quantity: item.quantity }) }
      return { kind: 'create', body: { request_id: value.body.request_id, warehouse_id: value.body.warehouse_id, items, customer_reference: value.body.customer_reference, remark: value.body.remark } }
    }
  } catch { /* 不执行损坏或不可访问的草稿。 */ }
}
