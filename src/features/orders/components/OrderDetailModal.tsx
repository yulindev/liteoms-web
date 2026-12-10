import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { Alert, Descriptions, Spin, Table, Tabs } from 'antd'
import { useEffect, useState } from 'react'
import { getRequestError } from '../../../shared/api/http-client'
import { formatMoney } from '../../../shared/utils/money'
import { getOrder } from '../api/order-api'
import type { OrderDetail } from '../api/order-api'
import { DocumentHistory, EventHistory } from './OrderHistory'

/** 详情使用一致性快照展示收货信息和数量，历史通过分页子资源读取。 */
export function OrderDetailModal({ orderId, onClose }: { orderId: number; onClose: () => void }) {
  const [detail, setDetail] = useState<OrderDetail>()
  const [error, setError] = useState<string>()
  useEffect(() => { const controller = new AbortController(); void getOrder(orderId, controller.signal).then((value) => { if (!controller.signal.aborted) setDetail(value) }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, '订单详情加载失败')) }); return () => controller.abort() }, [orderId])
  return <Modal open title="订单详情" width={1150} footer={null} onCancel={onClose}>
    {error ? <Alert type="error" title={error} /> : !detail ? <Spin /> : <>
      <Descriptions column={2} items={[
        { key: 'no', label: '订单号', children: detail.order_no }, { key: 'source', label: '来源', children: detail.source_type === 'manual' ? '手工' : '模拟渠道' },
        { key: 'warehouse', label: '仓库', children: detail.warehouse_name }, { key: 'state', label: '生命周期', children: detail.lifecycle === 'open' ? '处理中' : '已结束' },
        { key: 'progress', label: '数量进度', children: `订购 ${detail.ordered_quantity} / 待履约 ${detail.remaining_quantity} / 已取消 ${detail.cancelled_quantity} / 已发货 ${detail.shipped_quantity}` },
        { key: 'amount', label: '原始总额', children: `¥ ${formatMoney(detail.total_amount)}` }, { key: 'cancelled', label: '取消金额', children: `¥ ${formatMoney(detail.cancelled_amount)}` }, { key: 'shipped', label: '发货金额', children: `¥ ${formatMoney(detail.shipped_amount)}` },
        { key: 'reference', label: '客户参考信息', children: detail.customer_reference }, { key: 'remark', label: '订单备注', children: detail.remark },
        { key: 'recipient', label: '收货人', children: detail.recipient.name }, { key: 'phone', label: '联系电话', children: detail.recipient.phone },
        { key: 'address', label: '收货地址', children: [detail.recipient.province, detail.recipient.city, detail.recipient.district, detail.recipient.address_line].filter(Boolean).join(' ') }, { key: 'postal', label: '邮编', children: detail.recipient.postal_code },
      ]} />
      <Tabs destroyOnHidden items={[
        { key: 'items', label: '明细与预留', children: <Table rowKey="id" dataSource={detail.items} pagination={false} scroll={{ x: 900 }} columns={[{ title: '商品快照', dataIndex: 'product_name' }, { title: 'SKU', dataIndex: 'sku_code' }, { title: '规格快照', dataIndex: 'sku_name' }, { title: '成交单价（元）', render: (_, item) => formatMoney(item.price) }, { title: '订购', dataIndex: 'quantity' }, { title: '待履约 / 剩余预留', dataIndex: 'remaining_reserved' }, { title: '已取消', dataIndex: 'released_quantity' }, { title: '已出库', dataIndex: 'consumed_quantity' }]} /> },
        { key: 'shipments', label: '发货记录', children: <DocumentHistory orderId={orderId} kind="ship" /> },
        { key: 'cancellations', label: '取消记录', children: <DocumentHistory orderId={orderId} kind="cancel" /> },
        { key: 'events', label: '操作时间线', children: <EventHistory orderId={orderId} /> },
      ]} />
    </>}
  </Modal>
}
