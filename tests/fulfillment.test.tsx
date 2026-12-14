import { renderWithAccess as render } from './access-fixtures'
import { StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ProductSKUsModal } from '../src/features/products/components/ProductSKUsModal'
import { AdmitStockModal } from '../src/features/inventory/components/AdmitStockModal'
import { WarehousesPage } from '../src/features/warehouses/pages/WarehousesPage'
import { OrderDetailModal } from '../src/features/orders/components/OrderDetailModal'
import { listSKUs, saveSKU } from '../src/features/products/api/sku-api'
import { admitInventory } from '../src/features/inventory/api/inventory-api'
import {
  listWarehouses,
  saveWarehouse,
  setDefaultWarehouse,
  setWarehouseStatus,
} from '../src/features/warehouses/api/warehouse-api'
import {
  getOrder,
  getDocument,
  listDocuments,
  listOrderEvents,
} from '../src/features/orders/api/order-api'
import { HttpError } from '../src/shared/api/http-client'

import { ORDER_DETAIL, SHIPMENT } from './fixtures/order'

vi.mock('../src/features/products/api/sku-api', () => ({ listSKUs: vi.fn(), saveSKU: vi.fn() }))
vi.mock('../src/features/inventory/api/inventory-api', () => ({ admitInventory: vi.fn() }))
vi.mock('../src/features/warehouses/api/warehouse-api', () => ({
  listWarehouses: vi.fn(),
  saveWarehouse: vi.fn(),
  setDefaultWarehouse: vi.fn(),
  setWarehouseStatus: vi.fn(),
}))
vi.mock('../src/features/orders/api/order-api', () => ({
  getOrder: vi.fn(),
  getDocument: vi.fn(),
  listDocuments: vi.fn(),
  listOrderEvents: vi.fn(),
}))

/** 选择器和编辑表单测试使用不同仓库、商品和 SKU 标识，避免掩盖 ID 混用。 */
const warehouse = {
  id: 7,
  code: 'WH7',
  name: '测试仓',
  status: 'active' as const,
  is_default: true,
}
const sku = {
  id: 42,
  product_id: 3,
  product_name: '测试商品',
  sku_code: 'SKU42',
  name: '零元规格',
  price: 0,
  status: 'active' as const,
}
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listSKUs).mockResolvedValue({ items: [sku], total: 1 })
  vi.mocked(listWarehouses).mockResolvedValue({ items: [warehouse], total: 1 })
})

/** Ant Design 测试环境给弹框复用 test-id；按标题节点定位，避免嵌套弹框错误引用外层标题。 */
async function dialogByTitle(title: string) {
  const heading = await screen.findByText(title, {
    selector: '.ant-modal-title, .ant-drawer-title',
  })
  const dialog = heading.closest('[role="dialog"]')
  if (!(dialog instanceof HTMLElement)) {
    throw new Error('未找到弹框容器')
  }
  return within(dialog)
}

describe('逐项功能验收补充', () => {
  it('多 SKU 严格模式回填、失败保留、保存后新增不串值', async () => {
    vi.mocked(saveSKU)
      .mockRejectedValueOnce(new HttpError('network'))
      .mockResolvedValueOnce(undefined)
    render(
      <StrictMode>
        <ProductSKUsModal
          productId={3}
          canEdit
          onClose={vi.fn()}
        />
      </StrictMode>,
    )
    await userEvent.click(await screen.findByRole('button', { name: '编辑规格' }))
    const editor = await dialogByTitle('编辑 SKU')
    expect((editor.getByLabelText('SKU 编码') as HTMLInputElement).value).toBe('SKU42')
    expect((editor.getByLabelText('SKU 编码') as HTMLInputElement).disabled).toBe(true)
    expect((editor.getByLabelText('规格名称') as HTMLInputElement).value).toBe('零元规格')
    expect((editor.getByLabelText('单价（分）') as HTMLInputElement).value).toBe('0')
    fireEvent.change(editor.getByLabelText('规格名称'), { target: { value: '改后规格' } })
    await userEvent.click(editor.getByRole('button', { name: '保存规格' }))
    await editor.findByText('网络连接失败，请检查连接。')
    expect((editor.getByLabelText('规格名称') as HTMLInputElement).value).toBe('改后规格')
    await userEvent.click(editor.getByRole('button', { name: '保存规格' }))
    await waitFor(() =>
      expect(
        screen.queryByText('编辑 SKU', { selector: '.ant-modal-title, .ant-drawer-title' }),
      ).toBeNull(),
    )
    expect(saveSKU).toHaveBeenLastCalledWith(
      3,
      { sku_code: 'SKU42', name: '改后规格', price: 0, status: 'active' },
      42,
    )
    await userEvent.click(screen.getByRole('button', { name: '新增 SKU' }))
    const create = await dialogByTitle('新增 SKU')
    expect((create.getByLabelText('SKU 编码') as HTMLInputElement).value).toBe('')
    expect((create.getByLabelText('规格名称') as HTMLInputElement).value).toBe('')
    expect((create.getByLabelText('单价（分）') as HTMLInputElement).value).toBe('0')
  })
  it('仓库严格模式回填、失败保留输入，保存使用仓库标识', async () => {
    vi.mocked(saveWarehouse)
      .mockRejectedValueOnce(new HttpError('network'))
      .mockResolvedValueOnce(undefined)
    render(
      <StrictMode>
        <WarehousesPage canEdit />
      </StrictMode>,
    )
    await userEvent.click(await screen.findByRole('button', { name: /编\s*辑/ }))
    const editor = await dialogByTitle('编辑仓库')
    expect((editor.getByLabelText('仓库编码') as HTMLInputElement).value).toBe('WH7')
    expect((editor.getByLabelText('仓库编码') as HTMLInputElement).disabled).toBe(true)
    expect((editor.getByLabelText('仓库名称') as HTMLInputElement).value).toBe('测试仓')
    fireEvent.change(editor.getByLabelText('仓库名称'), { target: { value: '改后仓库' } })
    await userEvent.click(editor.getByRole('button', { name: '保存' }))
    await editor.findByText('网络连接失败，请检查连接。')
    expect((editor.getByLabelText('仓库名称') as HTMLInputElement).value).toBe('改后仓库')
    await userEvent.click(editor.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(saveWarehouse).toHaveBeenLastCalledWith({ code: 'WH7', name: '改后仓库' }, 7)
  })
  it('仓库设为默认与停用均需先确认，再调用对应接口', async () => {
    const ordinary = { ...warehouse, is_default: false }
    vi.mocked(listWarehouses).mockResolvedValue({ items: [ordinary], total: 1 })
    vi.mocked(setDefaultWarehouse).mockResolvedValue(undefined)
    vi.mocked(setWarehouseStatus).mockResolvedValue(undefined)
    render(<WarehousesPage canEdit />)
    await userEvent.click(await screen.findByRole('button', { name: '设为默认' }))
    expect(setDefaultWarehouse).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'OK' }))
    await waitFor(() => expect(setDefaultWarehouse).toHaveBeenCalledWith(7))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'OK' })).toBeNull())
    await userEvent.click(screen.getByRole('button', { name: /停\s*用/ }))
    expect(setWarehouseStatus).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'OK' }))
    await waitFor(() => expect(setWarehouseStatus).toHaveBeenCalledWith(ordinary))
  })
  it('入仓必须选择 SKU，使用默认仓库与全局 SKU 标识提交', async () => {
    vi.mocked(admitInventory).mockResolvedValue(undefined)
    const success = vi.fn()
    render(
      <StrictMode>
        <AdmitStockModal
          warehouses={[warehouse]}
          onClose={vi.fn()}
          onSuccess={success}
        />
      </StrictMode>,
    )
    await userEvent.click(screen.getByRole('button', { name: '保存' }))
    await screen.findByText('请选择 SKU')
    expect(admitInventory).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: '选择 SKU' }))
    const picker = await dialogByTitle('选择 SKU')
    await userEvent.click(await picker.findByRole('button', { name: /选\s*择/ }))
    await userEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(admitInventory).toHaveBeenCalledWith(7, 42))
    expect(success).toHaveBeenCalledTimes(1)
  })
  it('订单详情展示快照、已出库数量、发货单与操作记录', async () => {
    vi.mocked(getOrder).mockResolvedValue({
      ...ORDER_DETAIL,
      id: 11,
      total_amount: 600,
      remaining_amount: 0,
      shipped_amount: 600,
      lifecycle: 'closed',
      closed_at: '2026-12-09T01:00:00Z',
      remaining_quantity: 0,
      shipped_quantity: 2,
      outcome: 'fulfilled',
      fulfillment_progress: 'full',
      items: [
        { ...ORDER_DETAIL.items[0], price: 300, remaining_reserved: 0, consumed_quantity: 2 },
      ],
    })
    vi.mocked(listDocuments).mockResolvedValue({ items: [SHIPMENT], total: 1 })
    vi.mocked(getDocument).mockResolvedValue(SHIPMENT)
    vi.mocked(listOrderEvents).mockResolvedValue({
      items: [
        {
          id: 16,
          type: 'shipped',
          actor_type: 'user',
          actor_key: 'user:1',
          operator_id: 1,
          reason: '',
          reason_code: '',
          reason_label_snapshot: '',
          request_id: 'ship-test',
          shipment_id: 15,
          cancellation_id: null,
          created_at: '2026-12-09T01:00:00Z',
        },
      ],
      total: 1,
    })
    render(
      <StrictMode>
        <OrderDetailModal
          orderId={11}
          onClose={vi.fn()}
        />
      </StrictMode>,
    )
    await screen.findByText('历史商品快照')
    expect(screen.getByText('OLD-SKU42')).toBeTruthy()
    expect(screen.getByText('已结束')).toBeTruthy()
    expect(screen.getAllByText('¥ 6.00').length).toBe(2)
    await userEvent.click(screen.getByRole('tab', { name: '发货记录' }))
    await screen.findByText('SH-TEST')
    await userEvent.click(screen.getByRole('tab', { name: '操作时间线' }))
    await screen.findByText('发货并出库')
    expect(screen.getByText('发货并出库')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: '发货单 15' }))
    await screen.findByText('模拟承运商')
    expect(getDocument).toHaveBeenCalledWith(15, 'ship', expect.any(AbortSignal))
    expect(getOrder).toHaveBeenCalledWith(11, expect.any(AbortSignal))
  })
})
