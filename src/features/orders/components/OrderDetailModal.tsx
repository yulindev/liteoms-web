import { Alert, Descriptions, Modal, Spin, Table, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { getRequestError } from '../../../shared/api/http-client'
import { getOrder } from '../api/order-api'
import type { OrderDetail } from '../api/order-api'

/** 详情展示价格快照、预留数量和操作记录，不在此修改订单状态。 */
export function OrderDetailModal({ orderId, onClose }: { orderId: number; onClose: () => void }) {
  // 独立加载详情，关闭后取消请求。
  const [detail, setDetail] = useState<OrderDetail>()
  const [error, setError] = useState<string>()
  useEffect(() => { const controller = new AbortController(); void getOrder(orderId, controller.signal).then((value) => { if (!controller.signal.aborted) setDetail(value) }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, '订单详情加载失败')) }); return () => controller.abort() }, [orderId])
  return <Modal open title="订单详情" width={1100} footer={null} onCancel={onClose}>
    {error ? <Alert type="error" title={error} /> : !detail ? <Spin /> : <>
      <Descriptions column={2} items={[
        { key: 'no', label: '订单号', children: detail.order_no }, { key: 'warehouse', label: '仓库', children: detail.warehouse_name },
        { key: 'status', label: '状态', children: { pending: '待发货', cancelled: '已取消', shipped: '已发货' }[detail.status] },
        { key: 'amount', label: '总额', children: `¥ ${(detail.total_amount / 100).toFixed(2)}` },
        { key: 'customer', label: '客户参考信息', children: detail.customer_reference }, { key: 'remark', label: '备注', children: detail.remark },
      ]} />
      <Table rowKey="id" dataSource={detail.items} pagination={false} scroll={{ x: 900 }} columns={[
        { title: '商品快照', dataIndex: 'product_name' }, { title: 'SKU', dataIndex: 'sku_code' }, { title: '规格', dataIndex: 'sku_name' },
        { title: '成交单价（元）', render: (_, item) => (item.price / 100).toFixed(2) }, { title: '订购', dataIndex: 'quantity' },
        { title: '剩余预留', dataIndex: 'remaining_reserved' }, { title: '已取消', dataIndex: 'released_quantity' }, { title: '已出库', dataIndex: 'consumed_quantity' },
      ]} />
      <Typography.Title level={5}>发货记录</Typography.Title>
      <Table rowKey="id" dataSource={detail.shipments} pagination={false} columns={[{ title: '发货单 ID', dataIndex: 'id' }, { title: '操作人 ID', dataIndex: 'operator_id' }, { title: '时间', render: (_, item) => new Date(item.created_at).toLocaleString() }]} />
      <Typography.Title level={5}>操作记录</Typography.Title>
      <Table rowKey="id" dataSource={detail.events} pagination={false} columns={[{ title: '操作', render: (_, item) => ({ created: '创建并预留', cancelled: '取消并释放', shipped: '发货并出库' })[item.type] ?? item.type }, { title: '操作人 ID', dataIndex: 'operator_id' }, { title: '原因', dataIndex: 'reason' }, { title: '时间', render: (_, item) => new Date(item.created_at).toLocaleString() }]} />
    </>}
  </Modal>
}
