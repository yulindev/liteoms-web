import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { Alert, Button } from 'antd'
import { useEffect, useState } from 'react'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { listReservations } from '../../orders/api/order-api'
import type { Reservation } from '../../orders/api/order-api'
import { OrderDetailModal } from '../../orders/components/OrderDetailModal'
import type { Stock } from '../api/inventory-api'

/** 从库存追溯预留所属订单；操作员只能看到其有权访问的订单。 */
export function ReservationsModal({ stock, onClose }: { stock: Stock; onClose: () => void }) {
  const [query, setQuery] = useState({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Reservation[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [orderId, setOrderId] = useState<number>()
  useEffect(() => { const controller = new AbortController(); setLoading(true); setError(undefined); void listReservations(stock.id, query.page, query.pageSize, controller.signal).then((result) => { if (!controller.signal.aborted) { setRows(result.items); setTotal(result.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, '库存占用加载失败')) }).finally(() => { if (!controller.signal.aborted) setLoading(false) }); return () => controller.abort() }, [stock.id, query, revision])
  return <Modal open title={`${stock.sku_code} · 库存占用追溯`} width={1100} footer={null} onCancel={onClose}>
    <Alert type="info" title="记录包含历史已释放和已出库数量。当前预留以剩余数量为准；列表受订单访问权限限制。" />
    <SearchTable<Reservation, object> rowKey="id" dataSource={rows} total={total} loading={loading} error={error} {...query} onPageChange={(page, pageSize) => setQuery({ page, pageSize })} onRefresh={() => setRevision((value) => value + 1)} columns={[{ title: '预留 ID', dataIndex: 'id' }, { title: '订单', render: (_, row) => <Button size="small" variant="text" color="primary" onClick={() => setOrderId(row.order_id)}>{row.order_no}</Button> }, { title: '明细 ID', dataIndex: 'order_item_id' }, { title: '原始预留', dataIndex: 'quantity' }, { title: '已释放', dataIndex: 'released_quantity' }, { title: '已出库', dataIndex: 'consumed_quantity' }, { title: '剩余预留', dataIndex: 'remaining_quantity' }]} />
    {orderId && <OrderDetailModal orderId={orderId} onClose={() => setOrderId(undefined)} />}
  </Modal>
}
