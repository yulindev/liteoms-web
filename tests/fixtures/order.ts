import type { OrderDetail, Document } from '../../src/features/orders/api/order-api'

/** 完整新协议快照，用于验证数量守恒、版本与收货信息的界面行为。 */
export const ORDER_DETAIL: OrderDetail = {
  id: 7, order_no: 'MO-test', source_type: 'manual', warehouse_id: 1, warehouse_name: '一仓', created_by: 2, customer_reference: '客户', remark: '', currency: 'CNY', total_amount: 200, lifecycle: 'open', version: 0, created_at: '2026-12-09T00:00:00Z', closed_at: null,
  ordered_quantity: 2, remaining_quantity: 2, cancelled_quantity: 0, shipped_quantity: 0, cancelled_amount: 0, shipped_amount: 0, remaining_amount: 200, fulfillment_progress: 'none', cancellation_progress: 'none', outcome: 'open',
  recipient: { name: '演示收货人', phone: '000-00000000', province: '演示省', city: '演示市', district: '演示区', address_line: '虚构地址 1 号', postal_code: '' },
  items: [{ id: 13, sku_id: 42, product_name: '历史商品快照', sku_name: '历史规格', sku_code: 'OLD-SKU42', price: 100, quantity: 2, remaining_reserved: 2, released_quantity: 0, consumed_quantity: 0 }], shipments: [], cancellations: [], events: [],
}
/** 独立发货单，标识刻意不同于订单、SKU 与库存。 */
export const SHIPMENT: Document = { id: 15, number: 'SH-TEST', kind: 'ship', order_id: 7, operator_id: 1, reason: '', reason_code: '', reason_label_snapshot: '', carrier_name: '模拟承运商', tracking_no: 'TEST-001', remark: '', created_at: '2026-12-09T01:00:00Z', items: [{ order_item_id: 13, reservation_id: 29, quantity: 2, sku_code: 'OLD-SKU42', sku_name: '历史规格' }] }
