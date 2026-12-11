import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { Alert, Button, Descriptions, Spin, Table } from 'antd'
import { useEffect, useState } from 'react'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { getDocument, listDocuments, listOrderEvents } from '../api/order-api'
import type { Document, OrderEvent } from '../api/order-api'

/** 单据详情按所属订单鉴权，展示具体商品数量及来源。 */
export function DocumentModal({ documentId, kind, onClose }: { documentId: number; kind: 'cancel' | 'ship'; onClose: () => void }) {
  const [document, setDocument] = useState<Document>()
  const [error, setError] = useState<string>()
  useEffect(() => { const controller = new AbortController(); void getDocument(documentId, kind, controller.signal).then((value) => { if (!controller.signal.aborted) setDocument(value) }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, '单据加载失败')) }); return () => controller.abort() }, [documentId, kind])
  return <Modal open title={kind === 'ship' ? '发货单详情' : '取消单详情'} width={900} footer={null} onCancel={onClose}>
    {error ? <Alert type="error" title={error} /> : !document ? <Spin /> : <>
      <Descriptions items={[{ key: 'no', label: '单号', children: document.number }, { key: 'actor', label: '操作人 ID', children: document.operator_id }, { key: 'reason_category', label: '原因分类快照', children: document.reason_label_snapshot }, { key: 'reason', label: '原因 / 备注', children: document.reason || document.remark }, { key: 'carrier', label: '承运商', children: document.carrier_name }, { key: 'tracking', label: '运单号', children: document.tracking_no }, { key: 'at', label: '时间', children: new Date(document.created_at).toLocaleString() }]} />
      <Table rowKey="reservation_id" dataSource={document.items} pagination={false} columns={[{ title: 'SKU', dataIndex: 'sku_code' }, { title: '规格快照', dataIndex: 'sku_name' }, { title: '订单明细 ID', dataIndex: 'order_item_id' }, { title: '预留 ID', dataIndex: 'reservation_id' }, { title: '本次数量', dataIndex: 'quantity' }]} />
    </>}
  </Modal>
}
/** 每种单据历史独立分页，避免详情只展示最近二十条却无法继续查看。 */
export function DocumentHistory({ orderId, kind }: { orderId: number; kind: 'cancel' | 'ship' }) {
  const [query, setQuery] = useState({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Document[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [selected, setSelected] = useState<number>()
  useEffect(() => { const controller = new AbortController(); setLoading(true); setError(undefined); void listDocuments(orderId, kind, query.page, query.pageSize, controller.signal).then((value) => { if (!controller.signal.aborted) { setRows(value.items); setTotal(value.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, '履约记录加载失败')) }).finally(() => { if (!controller.signal.aborted) setLoading(false) }); return () => controller.abort() }, [orderId, kind, query, revision])
  return <>
    <SearchTable<Document, object> rowKey="id" dataSource={rows} loading={loading} total={total} error={error} {...query} onPageChange={(page, pageSize) => setQuery({ page, pageSize })} onRefresh={() => setRevision((value) => value + 1)} columns={[
      { title: '单号', render: (_, row) => <Button size="small" variant="text" color="primary" onClick={() => setSelected(row.id)}>{row.number}</Button> }, { title: '操作人 ID', dataIndex: 'operator_id' }, { title: '原因 / 备注', render: (_, row) => row.reason || row.remark }, { title: '承运商', dataIndex: 'carrier_name' }, { title: '运单号', dataIndex: 'tracking_no' }, { title: '时间', render: (_, row) => new Date(row.created_at).toLocaleString() },
    ]} />
    {selected && <DocumentModal documentId={selected} kind={kind} onClose={() => setSelected(undefined)} />}
  </>
}
/** 时间线分页串联请求和业务单据，系统身份直接显示系统执行标识。 */
export function EventHistory({ orderId }: { orderId: number }) {
  const [query, setQuery] = useState({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<OrderEvent[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  // 关联单据详情复用统一入口，仍由服务端校验所属订单权限。
  const [selected, setSelected] = useState<{ id: number; kind: 'ship' | 'cancel' }>()
  useEffect(() => { const controller = new AbortController(); setLoading(true); setError(undefined); void listOrderEvents(orderId, query.page, query.pageSize, controller.signal).then((value) => { if (!controller.signal.aborted) { setRows(value.items); setTotal(value.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, '操作记录加载失败')) }).finally(() => { if (!controller.signal.aborted) setLoading(false) }); return () => controller.abort() }, [orderId, query, revision])
  return <><SearchTable<OrderEvent, object> rowKey="id" dataSource={rows} loading={loading} total={total} error={error} {...query} onPageChange={(page, pageSize) => setQuery({ page, pageSize })} onRefresh={() => setRevision((value) => value + 1)} columns={[{ title: '操作', render: (_, row) => ({ created: '创建并预留', cancelled: '取消并释放', shipped: '发货并出库' })[row.type] ?? row.type }, { title: '执行身份', dataIndex: 'actor_key' }, { title: '请求标识', dataIndex: 'request_id' }, { title: '关联单据', render: (_, row) => row.shipment_id ? <Button size="small" variant="text" color="primary" onClick={() => setSelected({ id: row.shipment_id!, kind: 'ship' })}>发货单 {row.shipment_id}</Button> : row.cancellation_id ? <Button size="small" variant="text" color="primary" onClick={() => setSelected({ id: row.cancellation_id!, kind: 'cancel' })}>取消单 {row.cancellation_id}</Button> : '订单创建' }, { title: '原因分类快照', dataIndex: 'reason_label_snapshot' }, { title: '原因', dataIndex: 'reason' }, { title: '时间', render: (_, row) => new Date(row.created_at).toLocaleString() }]} />
    {selected && <DocumentModal documentId={selected.id} kind={selected.kind} onClose={() => setSelected(undefined)} />}
  </>
}
