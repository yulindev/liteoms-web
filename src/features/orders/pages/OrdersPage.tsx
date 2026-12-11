import { Alert, Button, DatePicker, Input, InputNumber, Select, Tag } from 'antd'
import { useEffect, useState } from 'react'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { useDurableMutation } from '../../../shared/hooks/use-durable-mutation'
import { formatMoney } from '../../../shared/utils/money'
import { warehouseOptions } from '../../warehouses/api/warehouse-api'
import type { Warehouse } from '../../warehouses/api/warehouse-api'
import { storeOptions } from '../../channels/api/channel-api'
import type { Store } from '../../channels/api/channel-api'
import { listOrders, parsePendingOrder, writeOrder } from '../api/order-api'
import type { Order, OrderQuery, OrderWrite, MutationResult, Outcome } from '../api/order-api'
import { CreateOrderModal } from '../components/CreateOrderModal'
import { FulfillmentModal } from '../components/FulfillmentModal'
import { OrderDetailModal } from '../components/OrderDetailModal'

/** 结果与生命周期分开显示，混合完成保留真实业务含义。 */
const OUTCOMES: Record<Outcome, string> = { open: '处理中', fulfilled: '全部发货', cancelled: '全部取消', mixed: '混合完成' }
/** 查询由页面持有；公共表格与持久化操作只接收配置和回调。 */
export function OrdersPage({ isAdmin, username }: { isAdmin: boolean; username: string }) {
  // 页面筛选、快照弹框和刷新序号互相独立。
  const [query, setQuery] = useState<OrderQuery>({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Order[]>([])
  const [total, setTotal] = useState(0)
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [stores, setStores] = useState<Store[]>([])
  const [loading, setLoading] = useState(false)
  const [queryError, setQueryError] = useState<string>()
  const [optionsError, setOptionsError] = useState<string>()
  const [feedback, setFeedback] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [creating, setCreating] = useState(false)
  const [fulfillment, setFulfillment] = useState<{ orderId: number; kind: 'cancel' | 'ship' }>()
  const [detailId, setDetailId] = useState<number>()
  const mutation = useDurableMutation<OrderWrite, MutationResult>({ storageKey: `liteoms.orders.fulfillment.v1:${username}`, parse: parsePendingOrder, execute: writeOrder, onSuccess: (result) => { setFeedback(`订单 ${result.order.order_no}：${OUTCOMES[result.order.outcome]}`); setRevision((value) => value + 1) } })
  useEffect(() => {
    const controller = new AbortController()
    void Promise.all([warehouseOptions(controller.signal), isAdmin ? storeOptions(controller.signal) : Promise.resolve([])]).then(([warehouseRows, storeRows]) => { if (!controller.signal.aborted) { setWarehouses(warehouseRows); setStores(storeRows); setOptionsError(undefined) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setOptionsError(getRequestError(failure, '筛选选项加载失败，请刷新页面')) })
    return () => controller.abort()
  }, [isAdmin])
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setQueryError(undefined)
    void listOrders(query, controller.signal).then((result) => { if (!controller.signal.aborted) { setRows(result.items); setTotal(result.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setQueryError(getRequestError(failure, '订单加载失败')) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, revision])
  return <>
    {!isAdmin && <Alert type="info" title="可以创建订单、查询和取消自己的订单；发货由管理员处理。" />}
    {feedback && <Alert type="success" title={feedback} />}
    {mutation.error && <Alert type="error" title={mutation.error} />}
    {mutation.pending && <Alert type="warning" title="有一笔订单操作结果待确认" description="已保存原请求；请确认原操作结果后再进行其他操作。" action={<Button aria-label="确认原操作结果" loading={mutation.busy} onClick={() => { if (mutation.pending) void mutation.submit(mutation.pending) }}>确认原操作结果</Button>} />}
    <SearchTable<Order, Omit<OrderQuery, 'page' | 'pageSize'>> rowKey="id" dataSource={rows} total={total} loading={loading} page={query.page} pageSize={query.pageSize} error={queryError ?? optionsError} scroll={{ x: 1500 }}
      onPageChange={(page, pageSize) => setQuery({ ...query, page, pageSize })} onRefresh={() => setRevision((value) => value + 1)} onSearch={(values) => setQuery({ ...values, page: 1, pageSize: query.pageSize })} onReset={() => setQuery({ page: 1, pageSize: query.pageSize })}
      toolbar={<Button type="primary" disabled={mutation.busy || !!mutation.pending || !!optionsError} onClick={() => { mutation.setError(undefined); setCreating(true) }}>创建订单</Button>}
      searchColumns={[
        { key: 'order_no', label: '订单号', element: <Input allowClear />, rules: [{ max: 64 }] },
        { key: 'customer_reference', label: '客户参考信息', element: <Input allowClear />, rules: [{ max: 200 }] },
        { key: 'lifecycle', label: '生命周期', element: <Select allowClear className="w-full min-w-0" options={[{ value: 'open', label: '处理中' }, { value: 'closed', label: '已完成' }]} /> },
        { key: 'source_type', label: '来源', element: <Select allowClear className="w-full min-w-0" options={[{ value: 'manual', label: '手工' }, { value: 'channel', label: '渠道' }]} /> },
        { key: 'created_range', label: '创建时间区间（截止不含）', element: <DatePicker.RangePicker showTime format="YYYY-MM-DD HH:mm:ss" placeholder={['开始时间', '截止时间']} className="w-full min-w-0" />, rules: [{ validator: async (_, range: OrderQuery['created_range']) => { if (range && !range[0].isBefore(range[1])) throw new Error('截止时间必须晚于开始时间') } }] },

        { key: 'warehouse_id', label: '仓库', element: <Select allowClear className="w-full min-w-0" options={warehouses.map((item) => ({ value: item.id, label: item.name }))} /> },
        ...(isAdmin ? [{ key: 'store_id' as const, label: '店铺', element: <Select allowClear className="w-full min-w-0" options={stores.map((item) => ({ value: item.id, label: item.name }))} /> }, { key: 'created_by' as const, label: '创建人 ID', element: <InputNumber className="w-full min-w-0" min={1} precision={0} /> }] : []),
      ]} columns={[
        { title: '订单号', dataIndex: 'order_no' }, { title: '来源', render: (_, row) => row.source_type === 'manual' ? '手工' : '渠道' }, { title: '仓库', dataIndex: 'warehouse_name' }, { title: '客户参考信息', dataIndex: 'customer_reference' },
        { title: '总额（元）', render: (_, row) => formatMoney(row.total_amount) }, { title: '订购 / 待处理 / 出库 / 取消', render: (_, row) => `${row.ordered_quantity} / ${row.remaining_quantity} / ${row.shipped_quantity} / ${row.cancelled_quantity}` },
        { title: '结果', render: (_, row) => <Tag>{OUTCOMES[row.outcome]}</Tag> }, { title: '创建时间', render: (_, row) => new Date(row.created_at).toLocaleString() },
        { fixed: 'right' as const, width: isAdmin ? 232 : 160, className: 'whitespace-nowrap', title: '操作', render: (_, row) => <><Button variant="text" color="primary" size="small" onClick={() => setDetailId(row.id)}>详情</Button>{row.lifecycle === 'open' && <><Button size="small" variant="text" color="danger" disabled={mutation.busy || !!mutation.pending} onClick={() => { mutation.setError(undefined); setFulfillment({ orderId: row.id, kind: 'cancel' }) }}>部分取消</Button>{isAdmin && <Button size="small" variant="text" color="primary" disabled={mutation.busy || !!mutation.pending} onClick={() => { mutation.setError(undefined); setFulfillment({ orderId: row.id, kind: 'ship' }) }}>分批发货</Button>}</>}</> },
      ]} />
    {creating && <CreateOrderModal warehouses={warehouses} busy={mutation.busy} error={mutation.error} onClose={() => setCreating(false)} onSubmit={mutation.submit} />}
    {fulfillment && <FulfillmentModal {...fulfillment} busy={mutation.busy} error={mutation.error} onClose={() => setFulfillment(undefined)} onSubmit={mutation.submit} />}
    {detailId && <OrderDetailModal orderId={detailId} onClose={() => setDetailId(undefined)} />}
  </>
}
