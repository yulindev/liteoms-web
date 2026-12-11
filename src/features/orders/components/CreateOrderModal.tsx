import { PagePopconfirm as Popconfirm } from '../../../shared/ui/PagePopconfirm'
import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { formatMoney } from '../../../shared/utils/money'
import { recipientColumns, toRecipient } from './recipient-fields'
import type { RecipientFields } from './recipient-fields'
import { Alert, Button, Form, Input, InputNumber, Select, Space, Table } from 'antd'
import { useState } from 'react'
import { SchemaForm } from '../../../shared/ui/SchemaForm'
import { StockPickerModal } from '../../inventory/components/StockPickerModal'
import type { Stock } from '../../inventory/api/inventory-api'
import type { Warehouse } from '../../warehouses/api/warehouse-api'
import type { OrderWrite } from '../api/order-api'

/** 订单表头由配置表单维护，明细使用独立受控表格。 */
interface Values extends RecipientFields { warehouse_id: number; customer_reference: string; remark: string }
/** 明细保留查询快照，仅用于输入提示；实际价格和库存以后端为准。 */
interface DraftLine { stock: Stock; quantity: number }
/** 创建订单立即预留库存，不提供创建后直接编辑功能。 */
export function CreateOrderModal({ warehouses, busy, error, onClose, onSubmit }: { warehouses: Warehouse[]; busy: boolean; error?: string; onClose: () => void; onSubmit: (input: OrderWrite) => Promise<boolean> }) {
  // 切换仓库会清空明细，防止把原仓库存带到新仓。
  const [form] = Form.useForm<Values>()
  const warehouseId = Form.useWatch('warehouse_id', form)
  const [lines, setLines] = useState<DraftLine[]>([])
  const [picking, setPicking] = useState(false)
  const [localError, setLocalError] = useState<string>()
  /** 检查明细后生成一次逻辑操作的新请求号。 */
  async function submit(values: Values) {
    if (!lines.length) { setLocalError('请至少添加一个 SKU'); return }
    if (lines.some((line) => !Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 100000)) { setLocalError('每行数量必须为 1～100,000 的整数'); return }
    setLocalError(undefined)
    const closed = await onSubmit({ kind: 'create', body: { request_id: crypto.randomUUID(), warehouse_id: values.warehouse_id, customer_reference: values.customer_reference ?? '', remark: values.remark ?? '', recipient: toRecipient(values), items: lines.map((line) => ({ sku_id: line.stock.sku_id, quantity: line.quantity })) } })
    if (closed) onClose()
  }
  return <Modal open title="创建手工订单" width={1000} footer={null} onCancel={() => { if (!busy) onClose() }} closable={!busy} mask={{ closable: !busy }}>
    <Alert type="info" title="创建成功即预留库存；一个订单只使用一个仓库，支持部分取消和分批发货。" />
    {(error || localError) && <Alert type="error" title={localError ?? error} />}
    <SchemaForm<Values> form={form} disabled={busy} initialValues={{ warehouse_id: warehouses.find((item) => item.is_default)?.id, customer_reference: '', remark: '' }} onFinish={(values) => void submit(values)} actions={null} columns={[
      { key: 'warehouse_id', label: '履约仓库', element: <Select onChange={() => setLines([])} options={warehouses.filter((item) => item.status === 'active').map((item) => ({ value: item.id, label: item.name }))} />, rules: [{ required: true }] },
      { key: 'customer_reference', label: '客户参考信息', element: <Input />, rules: [{ max: 200 }] },
      { key: 'remark', label: '订单备注', element: <Input.TextArea />, rules: [{ max: 1000 }] },
      ...recipientColumns<Values>(),
    ]} />
    <Space><Button disabled={busy || !warehouseId || lines.length >= 50} onClick={() => setPicking(true)}>添加本仓 SKU</Button><span>最多 50 行；库存与成交金额以提交结果为准。</span></Space>
    <div data-page-dirty={lines.length > 0 ? "true" : undefined}><Table<DraftLine> scroll={{ x: 900 }} rowKey={(line) => line.stock.sku_id} dataSource={lines} pagination={false} columns={[
      { title: '商品 / 规格', render: (_, line) => `${line.stock.product_name} / ${line.stock.sku_name}` },
      { title: 'SKU', render: (_, line) => line.stock.sku_code }, { title: '查询时可用', render: (_, line) => line.stock.available },
      { title: '单价（元）', render: (_, line) => formatMoney(line.stock.price) },
      { title: '数量', render: (_, line) => <InputNumber aria-label={`${line.stock.sku_code} 数量`} disabled={busy} min={1} max={100000} precision={0} value={line.quantity} onChange={(value) => setLines((current) => current.map((item) => item.stock.id === line.stock.id ? { ...item, quantity: value ?? 0 } : item))} /> },
      { fixed: 'right' as const, width: 88, className: 'whitespace-nowrap', title: '操作', render: (_, line) => <Popconfirm title={`确认移除 ${line.stock.sku_code}？`} description="仅移除当前订单草稿明细，不改变实际库存。" disabled={busy} okButtonProps={{ danger: true, disabled: busy }} onConfirm={() => { if (!busy) setLines((current) => current.filter((item) => item.stock.id !== line.stock.id)) }}><Button size="small" variant="text" color="danger" disabled={busy}>移除</Button></Popconfirm> },
    ]} /></div>
    <Button type="primary" loading={busy} onClick={() => form.submit()}>创建并预留库存</Button>
    {picking && warehouseId && <StockPickerModal warehouseId={warehouseId} onClose={() => setPicking(false)} onSelect={(stock) => {
      if (lines.some((line) => line.stock.sku_id === stock.sku_id)) { setLocalError('同一订单不能重复添加 SKU') } else { setLines([...lines, { stock, quantity: 1 }]); setLocalError(undefined) }
      setPicking(false)
    }} />}
  </Modal>
}
