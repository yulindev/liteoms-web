import { AccessContext } from '../../shared/access/access'
import { sessionFixture } from '../../../tests/access-fixtures'
import { renderWithAccess as render } from '../../../tests/access-fixtures'
import { ConfigProvider } from 'antd'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'

import { DictionaryFixture } from '../../../tests/fixtures/dictionaries'
import { HttpError } from '../../shared/api/http-client'
import { ORDER_DETAIL } from '../../../tests/fixtures/order'

import type * as MockedModule from './api/order-api'
import { OrdersPage } from './pages/OrdersPage'
import { CreateOrderModal } from './components/CreateOrderModal'
import { listOrders, writeOrder, getOrder } from './api/order-api'

vi.mock('./api/order-api', async (original) => ({
  ...(await original<typeof MockedModule>()),
  listOrders: vi.fn(),
  writeOrder: vi.fn(),
  getOrder: vi.fn(),
}))
vi.mock('../channels/api/channel-api', () => ({ storeOptions: vi.fn().mockResolvedValue([]) }))
vi.mock('../warehouses/api/warehouse-api', () => ({
  getWarehouseOption: vi.fn().mockImplementation(async (id: number) => ({
    id,
    code: 'W' + id,
    name: '一仓',
    status: 'active',
    is_default: true,
  })),
  listWarehouses: vi.fn().mockResolvedValue({
    items: [{ id: 1, code: 'W1', name: '一仓', status: 'active', is_default: true }],
    total: 1,
  }),
  warehouseOptions: vi
    .fn()
    .mockResolvedValue([{ id: 1, code: 'W1', name: '一仓', status: 'active', is_default: true }]),
}))
vi.mock('../inventory/components/StockPickerModal', () => ({
  StockPickerModal: ({ onSelect }: { onSelect: (value: object) => void }) => (
    <button
      onClick={() =>
        onSelect({
          id: 10,
          sku_id: 1,
          sku_code: 'S1',
          sku_name: '白色',
          product_name: '杯子',
          warehouse_id: 1,
          warehouse_name: '一仓',
          price: 100,
          on_hand: 10,
          reserved: 0,
          available: 10,
          version: 1,
        })
      }
    >
      选择测试库存
    </button>
  ),
}))

beforeEach(() => {
  sessionStorage.clear()
  vi.clearAllMocks()
  vi.mocked(listOrders).mockResolvedValue({ items: [ORDER_DETAIL], total: 1 })
  vi.mocked(getOrder).mockResolvedValue(ORDER_DETAIL)
})

describe('订单履约页面', () => {
  it('操作员查询自己的订单，取消必须有数量及原因，不显示发货按钮', async () => {
    vi.mocked(writeOrder).mockResolvedValue({ order: ORDER_DETAIL, document: null })
    render(
      <DictionaryFixture>
        <AccessContext value={sessionFixture('operator', false).access}>
          <OrdersPage
            canReadAll={false}
            username="operator"
          />
        </AccessContext>
      </DictionaryFixture>,
    )
    await screen.findByText('MO-test')
    expect(screen.queryByRole('button', { name: '分批发货' })).toBeNull()
    fireEvent.change(screen.getByLabelText('订单号'), { target: { value: 'MO-test' } })
    fireEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
    await waitFor(() =>
      expect(listOrders).toHaveBeenLastCalledWith(
        expect.objectContaining({ order_no: 'MO-test', page: 1 }),
        expect.any(AbortSignal),
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: '部分取消' }))
    await screen.findByText('OLD-SKU42 / 历史规格')
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.click(dialog.getByRole('button', { name: '确认取消所选数量' }))
    await dialog.findByText('请填写 1～1000 字的取消原因')
    expect(writeOrder).not.toHaveBeenCalled()
    fireEvent.mouseDown(dialog.getByLabelText('取消原因分类'))
    fireEvent.click(await screen.findByText('其他取消原因'))
    fireEvent.change(dialog.getByLabelText('取消原因'), { target: { value: '客户取消' } })
    fireEvent.click(dialog.getByRole('button', { name: '确认取消所选数量' }))
    await dialog.findByText('请至少填写一个明细的本次数量')
    fireEvent.change(dialog.getByRole('spinbutton', { name: 'OLD-SKU42 本次数量' }), {
      target: { value: '1' },
    })
    fireEvent.click(dialog.getByRole('button', { name: '确认取消所选数量' }))
    await waitFor(() =>
      expect(writeOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'cancel',
          orderId: 7,
          body: expect.objectContaining({
            expected_order_version: 0,
            reason: '客户取消',
            items: [{ order_item_id: 13, quantity: 1 }],
          }),
        }),
      ),
    )
  })
  it('发货超时保存完整版本与数量，重新进入后只复用原请求', async () => {
    vi.mocked(writeOrder)
      .mockRejectedValueOnce(new HttpError('timeout'))
      .mockResolvedValueOnce({ order: ORDER_DETAIL, document: null })
    const view = render(
      <DictionaryFixture>
        <OrdersPage
          canReadAll
          username="admin"
        />
      </DictionaryFixture>,
    )
    await screen.findByText('MO-test')
    fireEvent.click(screen.getByRole('button', { name: '分批发货' }))
    await screen.findByText('OLD-SKU42 / 历史规格')
    fireEvent.click(screen.getByRole('button', { name: '选择全部剩余' }))
    fireEvent.click(screen.getByRole('button', { name: '确认发货所选数量' }))
    await screen.findByRole('button', { name: '确认原操作结果' })
    await waitFor(() => expect(writeOrder).toHaveBeenCalledTimes(1))
    const first = vi.mocked(writeOrder).mock.calls[0][0]
    expect(
      JSON.parse(sessionStorage.getItem('liteoms.orders.fulfillment.v1:admin') ?? 'null'),
    ).toEqual(first)
    view.unmount()
    render(
      <DictionaryFixture>
        <OrdersPage
          canReadAll
          username="admin"
        />
      </DictionaryFixture>,
    )
    fireEvent.click(await screen.findByRole('button', { name: '确认原操作结果' }))
    await waitFor(() => expect(writeOrder).toHaveBeenCalledTimes(2))
    expect(vi.mocked(writeOrder).mock.calls[1][0]).toEqual(first)
    await waitFor(() =>
      expect(sessionStorage.getItem('liteoms.orders.fulfillment.v1:admin')).toBeNull(),
    )
  })
  it('明确版本冲突保留输入，并提示重新读取订单版本', async () => {
    vi.mocked(writeOrder).mockRejectedValue(new HttpError('http', 409, 'order_version_conflict'))
    render(
      <DictionaryFixture>
        <OrdersPage
          canReadAll
          username="admin"
        />
      </DictionaryFixture>,
    )
    fireEvent.click(await screen.findByRole('button', { name: '分批发货' }))
    await screen.findByText('OLD-SKU42 / 历史规格')
    fireEvent.click(screen.getByRole('button', { name: '选择全部剩余' }))
    fireEvent.click(screen.getByRole('button', { name: '确认发货所选数量' }))
    await waitFor(() => expect(writeOrder).toHaveBeenCalledTimes(1))
    await waitFor(() =>
      expect(sessionStorage.getItem('liteoms.orders.fulfillment.v1:admin')).toBeNull(),
    )
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(
      (screen.getByRole('spinbutton', { name: 'OLD-SKU42 本次数量' }) as HTMLInputElement).value,
    ).toBe('2')
  })
  it('创建表单提交收货快照和本仓 SKU，不提交客户端价格', async () => {
    const submit = vi.fn().mockResolvedValue(false)
    render(
      <CreateOrderModal
        warehouses={[{ id: 1, code: 'W1', name: '一仓', status: 'active', is_default: true }]}
        busy={false}
        onClose={vi.fn()}
        onSubmit={submit}
      />,
    )
    fireEvent.click(await screen.findByRole('button', { name: '添加本仓 SKU' }))
    fireEvent.click(screen.getByRole('button', { name: '选择测试库存' }))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'S1 数量' }), {
      target: { value: '3' },
    })
    fireEvent.change(screen.getByLabelText('收货人'), { target: { value: '演示收货人' } })
    fireEvent.change(screen.getByLabelText('联系电话'), { target: { value: '000-00000000' } })
    fireEvent.change(screen.getByLabelText('详细地址'), { target: { value: '虚构地址 1 号' } })
    fireEvent.click(screen.getByRole('button', { name: '创建并预留库存' }))
    await waitFor(() => expect(submit).toHaveBeenCalled())
    expect(submit.mock.calls[0][0]).toEqual({
      kind: 'create',
      body: {
        request_id: expect.any(String),
        warehouse_id: 1,
        customer_reference: '',
        remark: '',
        recipient: {
          name: '演示收货人',
          phone: '000-00000000',
          province: '',
          city: '',
          district: '',
          address_line: '虚构地址 1 号',
          postal_code: '',
        },
        items: [{ sku_id: 1, quantity: 3 }],
      },
    })
  })
})

/** 草稿移除虽不写库，也必须先确认，取消时保留已编辑数量。 */
it('订单草稿明细移除先确认，取消不丢失数量，确认后仅移除草稿', async () => {
  const submit = vi.fn()
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <CreateOrderModal
        warehouses={[{ id: 1, code: 'W1', name: '一仓', status: 'active', is_default: true }]}
        busy={false}
        onClose={vi.fn()}
        onSubmit={submit}
      />
    </ConfigProvider>,
  )
  await waitFor(() =>
    expect(
      (screen.getByRole('button', { name: '添加本仓 SKU' }) as HTMLButtonElement).disabled,
    ).toBe(false),
  )
  fireEvent.click(screen.getByRole('button', { name: '添加本仓 SKU' }))
  fireEvent.click(screen.getByRole('button', { name: '选择测试库存' }))
  fireEvent.change(screen.getByRole('spinbutton', { name: 'S1 数量' }), { target: { value: '3' } })
  fireEvent.click(screen.getByRole('button', { name: /移\s*除/ }))
  await screen.findByText('仅移除当前订单草稿明细，不改变实际库存。')
  expect(screen.getByRole('spinbutton', { name: 'S1 数量' })).toBeTruthy()
  // 创建弹框没有默认底部按钮，Cancel 来自当前确认气泡。
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'OK' })).toBeNull())
  expect((screen.getByRole('spinbutton', { name: 'S1 数量' }) as HTMLInputElement).value).toBe('3')
  fireEvent.click(screen.getByRole('button', { name: /移\s*除/ }))
  fireEvent.click(await screen.findByRole('button', { name: 'OK' }))
  await waitFor(() => expect(screen.queryByRole('spinbutton', { name: 'S1 数量' })).toBeNull())
  expect(submit).not.toHaveBeenCalled()
})

it('工作台条件进入缓存页后可以重置，再次进入仍按本次条件查询', async () => {
  const changed = vi.fn()
  const page = render(
    <OrdersPage
      username="query-sync"
      canReadAll
      search="?work_view=first&warehouse_id=1"
      onQueryChange={changed}
    />,
  )
  await waitFor(() =>
    expect(listOrders).toHaveBeenLastCalledWith(
      expect.objectContaining({ work_view: 'first', warehouse_id: 1 }),
      expect.any(AbortSignal),
    ),
  )
  const calls = vi.mocked(listOrders).mock.calls.length
  fireEvent.click(screen.getByRole('button', { name: '重置' }))
  await waitFor(() => expect(changed).toHaveBeenLastCalledWith(''))
  await waitFor(() => expect(listOrders).toHaveBeenCalledTimes(calls + 1))
  expect(vi.mocked(listOrders).mock.lastCall?.[0].work_view).toBeUndefined()
  page.rerender(
    <OrdersPage
      username="query-sync"
      canReadAll
      search=""
      onQueryChange={changed}
    />,
  )
  page.rerender(
    <OrdersPage
      username="query-sync"
      canReadAll
      search="?work_view=continue&warehouse_id=1"
      onQueryChange={changed}
    />,
  )
  await waitFor(() =>
    expect(listOrders).toHaveBeenLastCalledWith(
      expect.objectContaining({ work_view: 'continue', warehouse_id: 1 }),
      expect.any(AbortSignal),
    ),
  )
  expect(screen.getByText('待继续发货')).toBeTruthy()
})
