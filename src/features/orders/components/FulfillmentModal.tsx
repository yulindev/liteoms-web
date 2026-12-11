import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { Alert, Button, Form, Input, InputNumber, Space, Spin, Table, Select } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { useDictionary } from '../../../shared/dictionaries/use-dictionary'
import { SchemaForm } from '../../../shared/ui/SchemaForm'
import { getRequestError } from '../../../shared/api/http-client'
import { formatMoney } from '../../../shared/utils/money'
import { getOrder } from '../api/order-api'
import type { OrderDetail, OrderWrite } from '../api/order-api'

/** 单据附加字段；数量单独受控，提交时生成不可变快照。 */
interface Values { reason_code: string; reason: string; carrier_name: string; tracking_no: string; remark: string }
/** 同一套选择明确数量的交互处理部分和全部剩余，不维护整单服务分支。 */
export function FulfillmentModal({ orderId, kind, busy, error, onClose, onSubmit }: { orderId: number; kind: 'cancel' | 'ship'; busy: boolean; error?: string; onClose: () => void; onSubmit: (value: OrderWrite) => Promise<boolean> }) {
  // 按目标单独加载并取消过期请求；快照版本在弹框整个生命周期保持不变。
  const dictionary = useDictionary('order_cancel_reason')
  const [detail, setDetail] = useState<OrderDetail>()
  const [loadError, setLoadError] = useState<string>()
  const [quantities, setQuantities] = useState<Record<number, number>>({})
  const [localError, setLocalError] = useState<string>()
  const [form] = Form.useForm<Values>()
  useEffect(() => { if (kind === 'cancel' && error && /分类|选项/.test(error)) void dictionary.refresh().catch(() => {}) }, [kind, error])
  // 只有尚未成功读取时才重试，隐藏后不静默升级编辑版本。
  const snapshotLoaded = useRef(false)
  useEffect(() => {
    if (snapshotLoaded.current) return
    const controller = new AbortController()
    void getOrder(orderId, controller.signal).then((value) => { if (!controller.signal.aborted) { snapshotLoaded.current = true; setDetail(value) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setLoadError(getRequestError(failure, '订单加载失败，请关闭后重试。')) })
    return () => controller.abort()
  }, [orderId])
  /** 明确选择本次数量，再绑定当前订单版本；不接受过期页面静默覆盖。 */
  async function submit(values: Values) {
    if (!detail) return
    const items = detail.items.map((line) => ({ order_item_id: line.id, quantity: quantities[line.id] ?? 0 })).filter((line) => line.quantity !== 0)
    if (!items.length) { setLocalError('请至少填写一个明细的本次数量'); return }
    if (items.some((line) => !Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > (detail.items.find((item) => item.id === line.order_item_id)?.remaining_reserved ?? 0))) { setLocalError('本次数量必须为正整数，且不能超过剩余预留'); return }
    setLocalError(undefined)
    const close = await onSubmit({ kind, orderId, body: { request_id: crypto.randomUUID(), expected_order_version: detail.version, items, reason: kind === 'cancel' ? values.reason : '', reason_code: kind === 'cancel' ? values.reason_code : '', carrier_name: kind === 'ship' ? values.carrier_name ?? '' : '', tracking_no: kind === 'ship' ? values.tracking_no ?? '' : '', remark: kind === 'ship' ? values.remark ?? '' : '' } })
    if (close) onClose()
  }
  return <Modal open title={kind === 'cancel' ? '部分取消' : '分批发货'} width={1050} footer={null} closable={!busy} mask={{ closable: !busy }} onCancel={() => { if (!busy) onClose() }}>
    {kind === 'cancel' && (!dictionary.snapshot || !dictionary.options.length || dictionary.error) && <Alert type="warning" title={dictionary.error ?? '取消原因分类不可用，请刷新字典。'} action={<Button onClick={() => void dictionary.refresh().catch(() => {})}>刷新字典</Button>} />}
    {loadError ? <Alert type="error" title={loadError} /> : !detail ? <Spin /> : <>
      <p>订单 {detail.order_no} · {detail.warehouse_name} · 当前版本 {detail.version}</p>
      <Alert type="info" title={kind === 'cancel' ? '仅释放本订单尚未发货的预留，已出库数量不可取消。' : '本次仅扣减所选数量，每次成功生成一张独立发货单。'} />
      {(localError || error) && <Alert type="error" title={localError ?? error} />}
      {detail.lifecycle === 'closed' && <Alert type="warning" title="订单已处理完成，请关闭后刷新列表。" />}
      <Space><Button disabled={busy || detail.lifecycle === 'closed'} onClick={() => setQuantities(Object.fromEntries(detail.items.map((line) => [line.id, line.remaining_reserved])))}>选择全部剩余</Button><Button disabled={busy} onClick={() => setQuantities({})}>清空数量</Button></Space>
      <div data-page-dirty={Object.values(quantities).some((value) => value > 0) ? "true" : undefined}><Table rowKey="id" dataSource={detail.items} pagination={false} scroll={{ x: 900 }} columns={[
        { title: 'SKU / 规格', render: (_, line) => `${line.sku_code} / ${line.sku_name}` }, { title: '成交价（元）', render: (_, line) => formatMoney(line.price) },
        { title: '订购', dataIndex: 'quantity' }, { title: '已取消', dataIndex: 'released_quantity' }, { title: '已出库', dataIndex: 'consumed_quantity' }, { title: '剩余预留', dataIndex: 'remaining_reserved' },
        { title: '本次数量', render: (_, line) => <InputNumber aria-label={`${line.sku_code} 本次数量`} min={0} max={line.remaining_reserved} precision={0} disabled={busy || line.remaining_reserved === 0 || detail.lifecycle === 'closed'} value={quantities[line.id] ?? 0} onChange={(value) => setQuantities((current) => ({ ...current, [line.id]: value ?? 0 }))} /> },
      ]} /></div>
      <SchemaForm<Values> form={form} disabled={busy || detail.lifecycle === 'closed'} initialValues={{ reason_code: '', reason: '', carrier_name: '', tracking_no: '', remark: '' }} actions={null} onFinish={(values) => void submit(values)} columns={kind === 'cancel' ? [
        { key: 'reason_code', label: '取消原因分类', element: <Select className="w-full min-w-0" options={dictionary.options} loading={dictionary.loading} />, rules: [{ required: true, message: '请选择取消原因分类' }, { validator: async (_, value: string) => { if (value && !dictionary.options.some((item) => item.value === value)) throw new Error('原分类已不可用，请重新选择') } }] },
        { key: 'reason', label: '取消原因', element: <Input.TextArea />, rules: [{ required: true, whitespace: true, max: 1000, message: '请填写 1～1000 字的取消原因' }] },
      ] : [
        { key: 'carrier_name', label: '承运商（可选）', element: <Input />, rules: [{ max: 100 }] },
        { key: 'tracking_no', label: '运单号（可选）', element: <Input />, rules: [{ max: 100 }] },
        { key: 'remark', label: '发货备注', element: <Input.TextArea />, rules: [{ max: 1000 }] },
      ]} />
      <Button variant="solid" color={kind === 'cancel' ? 'danger' : 'primary'} disabled={detail.lifecycle === 'closed'} loading={busy} onClick={() => form.submit()}>{kind === 'cancel' ? '确认取消所选数量' : '确认发货所选数量'}</Button>
    </>}
  </Modal>
}
