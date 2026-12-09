import { Alert, Button, Input, Modal, Popconfirm, Select, Space, Tag, Typography } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { SchemaForm } from '../../../shared/ui/SchemaForm'
import { HttpError, getRequestError } from '../../../shared/api/http-client'
import { warehouseOptions } from '../../warehouses/api/warehouse-api'
import type { Warehouse } from '../../warehouses/api/warehouse-api'
import { listOrders, readPendingOrder, writeOrder } from '../api/order-api'
import type { Order, OrderQuery, OrderStatus, OrderWrite } from '../api/order-api'
import { CreateOrderModal } from '../components/CreateOrderModal'
import { OrderDetailModal } from '../components/OrderDetailModal'

/** 首版订单状态显示文字。 */
const LABELS: Record<OrderStatus, string> = { pending: '待发货', cancelled: '已取消', shipped: '已发货' }
/** 订单页面拥有查询、权限交互和持久化原请求；实际库存规则由后端负责。 */
export function OrdersPage({ isAdmin, username }: { isAdmin: boolean; username: string }) {
  // 请求恢复按账号隔离；同标签页刷新后仍能重试原操作。
  const storageKey = `liteoms.orders.pending:${username}`
  const [pending, setPending] = useState(() => readPendingOrder(storageKey))
  const [query, setQuery] = useState<OrderQuery>({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Order[]>([])
  const [total, setTotal] = useState(0)
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [queryError, setQueryError] = useState<string>()
  const [warehouseError, setWarehouseError] = useState<string>()
  const [feedback, setFeedback] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [creating, setCreating] = useState(false)
  const [cancelling, setCancelling] = useState<Order>()
  const [detailId, setDetailId] = useState<number>()
  const lock = useRef(false)
  useEffect(() => { const controller = new AbortController(); void warehouseOptions(controller.signal).then((items) => { if (!controller.signal.aborted) setWarehouses(items) }).catch(() => { if (!controller.signal.aborted) setWarehouseError('仓库加载失败，请刷新页面重试') }); return () => controller.abort() }, [])
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setQueryError(undefined)
    void listOrders(query, controller.signal).then((result) => { if (!controller.signal.aborted) { setRows(result.items); setTotal(result.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setQueryError(getRequestError(failure, '订单加载失败')) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, revision])
  /** 写入前保存原内容；明确拒绝后允许修正，未知结果保持锁定，只重试原请求。 */
  async function submit(input: OrderWrite): Promise<boolean> {
    if (lock.current) return false
    lock.current = true; setBusy(true); setError(undefined); setFeedback(undefined)
    let saved = false // 只有保存原请求后才允许发送，存储失败保留表单。
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(input)); setPending(input); saved = true
      const result = await writeOrder(input)
      sessionStorage.removeItem(storageKey); setPending(undefined)
      setFeedback(`订单 ${result.order_no}：${LABELS[result.status]}`); setRevision((value) => value + 1)
      return true
    } catch (failure) {
      if (failure instanceof HttpError && failure.status !== undefined && [400, 403, 404, 409].includes(failure.status)) {
        sessionStorage.removeItem(storageKey); setPending(undefined); setRevision((value) => value + 1)
        setError(getRequestError(failure, '请求被拒绝，请检查订单状态、仓库及库存后重试'))
        return false
      }
      if (!saved) { setError('无法保存原请求，请检查浏览器存储后重试'); return false }
      setError(getRequestError(failure, '结果尚未确认，请确认原操作结果，勿重新创建请求'))
      return true
    } finally { lock.current = false; setBusy(false) }
  }
  return <>
    <Typography.Title level={2}>手工订单</Typography.Title>
    {!isAdmin && <Alert type="info" title="可以创建订单、查询和取消自己的订单；发货由管理员处理。" />}
    {feedback && <Alert type="success" title={feedback} />}
    {error && <Alert type="error" title={error} />}
    {pending && <Alert type="warning" title="有一笔订单操作结果待确认" description="原始请求已保存，确认不会重复预留或扣减库存。" action={<Button aria-label="确认原操作结果" loading={busy} onClick={() => void submit(pending)}>确认原操作结果</Button>} />}
    <SearchTable<Order, { status?: OrderStatus; order_no?: string; warehouse_id?: number }> rowKey="id" dataSource={rows} total={total} loading={loading} page={query.page} pageSize={query.pageSize} error={queryError ?? warehouseError} scroll={{ x: 1000 }}
      onPageChange={(page, pageSize) => setQuery({ ...query, page, pageSize })} onRefresh={() => setRevision((value) => value + 1)} onSearch={(values) => setQuery({ ...values, page: 1, pageSize: query.pageSize })} onReset={() => setQuery({ page: 1, pageSize: query.pageSize })}
      toolbar={<Button type="primary" disabled={busy || !!pending || !!warehouseError} onClick={() => { setError(undefined); setCreating(true) }}>创建订单</Button>}
      searchColumns={[
        { key: 'order_no', label: '订单号', element: <Input allowClear />, rules: [{ max: 64 }] },
        { key: 'status', label: '状态', element: <Select allowClear style={{ minWidth: 120 }} options={Object.entries(LABELS).map(([value, label]) => ({ value, label }))} /> },
        { key: 'warehouse_id', label: '仓库', element: <Select allowClear style={{ minWidth: 140 }} options={warehouses.map((item) => ({ value: item.id, label: item.name }))} /> },
      ]} columns={[
        { title: '订单号', dataIndex: 'order_no' }, { title: '仓库', dataIndex: 'warehouse_name' }, { title: '客户参考信息', dataIndex: 'customer_reference' },
        { title: '总额（元）', render: (_, row) => (row.total_amount / 100).toFixed(2) }, { title: '状态', render: (_, row) => <Tag>{LABELS[row.status]}</Tag> },
        { title: '创建时间', render: (_, row) => new Date(row.created_at).toLocaleString() },
        { title: '操作', render: (_, row) => <Space>
          <Button onClick={() => setDetailId(row.id)}>详情</Button>
          {row.status === 'pending' && <>
            <Button disabled={busy || !!pending} onClick={() => { setError(undefined); setCancelling(row) }}>取消订单</Button>
            {isAdmin && <Popconfirm okText="确认发货" cancelText="取消" title="确认整单发货？将扣减该订单预留的实际库存。" onConfirm={() => submit({ kind: 'ship', orderId: row.id, body: { request_id: crypto.randomUUID() } })}><Button disabled={busy || !!pending}>整单发货</Button></Popconfirm>}
          </>}
        </Space> },
      ]} />
    {creating && <CreateOrderModal warehouses={warehouses} busy={busy} error={error} onClose={() => setCreating(false)} onSubmit={submit} />}
    {cancelling && <Modal open title={`取消订单 ${cancelling.order_no}`} footer={null} closable={!busy} onCancel={() => { if (!busy) setCancelling(undefined) }}>
      {error && <Alert type="error" title={error} />}
      <SchemaForm<{ reason: string }> disabled={busy || !!pending} onFinish={(values) => { void submit({ kind: 'cancel', orderId: cancelling.id, body: { request_id: crypto.randomUUID(), reason: values.reason } }).then((close) => { if (close) setCancelling(undefined) }) }} columns={[{ key: 'reason', label: '取消原因', element: <Input.TextArea />, rules: [{ required: true, whitespace: true, max: 1000, message: '请填写 1～1000 字的取消原因' }] }]} />
    </Modal>}
    {detailId && <OrderDetailModal orderId={detailId} onClose={() => setDetailId(undefined)} />}
  </>
}
