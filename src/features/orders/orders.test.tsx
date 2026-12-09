import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { OrdersPage } from './pages/OrdersPage'
import { CreateOrderModal } from './components/CreateOrderModal'
import { listOrders, writeOrder } from './api/order-api'
import type { Order } from './api/order-api'
import { HttpError } from '../../shared/api/http-client'

vi.mock('./api/order-api', async (original) => ({ ...await original<typeof import('./api/order-api')>(), listOrders: vi.fn(), writeOrder: vi.fn() }))
vi.mock('../warehouses/api/warehouse-api', () => ({ warehouseOptions: vi.fn().mockResolvedValue([{ id: 1, code: 'W1', name: '一仓', status: 'active', is_default: true }]) }))
vi.mock('../inventory/components/StockPickerModal', () => ({ StockPickerModal: ({ onSelect }: { onSelect: (value: object) => void }) => <button onClick={() => onSelect({ id: 10, sku_id: 1, sku_code: 'S1', sku_name: '白色', product_name: '杯子', warehouse_id: 1, warehouse_name: '一仓', price: 100, on_hand: 10, reserved: 0, available: 10, version: 1 })}>选择测试库存</button> }))

/** 状态与金额的测试快照，标识和 SKU 标识刻意不同。 */
const order: Order = { id: 7, order_no: 'MO-test', warehouse_id: 1, warehouse_name: '一仓', created_by: 2, customer_reference: '客户', remark: '', currency: 'CNY', total_amount: 200, status: 'pending', version: 0, created_at: '2026-12-09T00:00:00Z' }
beforeEach(() => { sessionStorage.clear(); vi.clearAllMocks(); vi.mocked(listOrders).mockResolvedValue({ items: [order], total: 1 }) })

describe('手工订单页面', () => {
  it('操作员查询订单、取消必填原因并调用释放接口，没有发货按钮', async () => {
    vi.mocked(writeOrder).mockResolvedValue({ ...order, status: 'cancelled' })
    render(<OrdersPage isAdmin={false} username="operator" />)
    await screen.findByText('MO-test')
    expect(screen.queryByRole('button', { name: '整单发货' })).toBeNull()
    fireEvent.change(screen.getByLabelText('订单号'), { target: { value: 'MO-test' } })
    fireEvent.click(screen.getByRole('button', { name: '查 询' }))
    await waitFor(() => expect(listOrders).toHaveBeenLastCalledWith(expect.objectContaining({ order_no: 'MO-test', page: 1 }), expect.any(AbortSignal)))
    fireEvent.click(screen.getByRole('button', { name: '取消订单' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: '提 交' }))
    await within(dialog).findByText('请填写 1～1000 字的取消原因')
    expect(writeOrder).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('取消原因'), { target: { value: '客户取消' } })
    fireEvent.click(within(dialog).getByRole('button', { name: '提 交' }))
    await waitFor(() => expect(writeOrder).toHaveBeenCalledWith(expect.objectContaining({ kind: 'cancel', orderId: 7, body: expect.objectContaining({ reason: '客户取消' }) })))
  })
  it('管理员发货超时后保存原请求，重新进入页面后复用原请求确认', async () => {
    vi.mocked(writeOrder).mockRejectedValueOnce(new HttpError('timeout')).mockResolvedValueOnce({ ...order, status: 'shipped' })
    const view = render(<OrdersPage isAdmin username="admin" />)
    await screen.findByText('MO-test')
    fireEvent.click(screen.getByRole('button', { name: '整单发货' }))
    fireEvent.click(await screen.findByRole('button', { name: '确认发货' }))
    await screen.findByRole('button', { name: '确认原操作结果' })
    await waitFor(() => expect(writeOrder).toHaveBeenCalledTimes(1))
    const first = vi.mocked(writeOrder).mock.calls[0][0]
    expect(JSON.parse(sessionStorage.getItem('liteoms.orders.pending:admin') ?? 'null')).toEqual(first)
    view.unmount()
    render(<OrdersPage isAdmin username="admin" />)
    fireEvent.click(await screen.findByRole('button', { name: '确认原操作结果' }))
    await waitFor(() => expect(writeOrder).toHaveBeenCalledTimes(2))
    expect(vi.mocked(writeOrder).mock.calls[1][0]).toEqual(first)
    await waitFor(() => expect(sessionStorage.getItem('liteoms.orders.pending:admin')).toBeNull())
  })
  it('创建表单选择本仓 SKU，提交数量与仓库，不提交客户端价格', async () => {
    const submit = vi.fn().mockResolvedValue(false)
    render(<CreateOrderModal warehouses={[{ id: 1, code: 'W1', name: '一仓', status: 'active', is_default: true }]} busy={false} onClose={vi.fn()} onSubmit={submit} />)
    fireEvent.click(await screen.findByRole('button', { name: '添加本仓 SKU' }))
    fireEvent.click(screen.getByRole('button', { name: '选择测试库存' }))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'S1 数量' }), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: '创建并预留库存' }))
    await waitFor(() => expect(submit).toHaveBeenCalled())
    expect(submit.mock.calls[0][0]).toEqual({ kind: 'create', body: { request_id: expect.any(String), warehouse_id: 1, customer_reference: '', remark: '', items: [{ sku_id: 1, quantity: 3 }] } })
  })
})
