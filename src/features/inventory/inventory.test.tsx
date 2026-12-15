import { renderWithAccess as render } from '../../../tests/access-fixtures'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { DictionaryFixture } from '../../../tests/fixtures/dictionaries'
import { HttpError } from '../../shared/api/http-client'

import { InventoryPage } from './pages/InventoryPage'
import { InventoryWriteModal, readPending } from './components/InventoryWriteModal'
import { listInventory, listMovements, writeInventory } from './api/inventory-api'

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
  warehouseOptions: vi.fn().mockResolvedValue([]),
}))
vi.mock('./api/inventory-api', () => ({
  listInventory: vi.fn(),
  listMovements: vi.fn(),
  writeInventory: vi.fn(),
}))
/** 固定库存快照用于验证权限和盘点版本。 */
const stock = {
  id: 10,
  warehouse_id: 1,
  warehouse_name: '一仓',
  sku_name: '默认',
  price: 100,
  sku_id: 1,
  sku_code: 'S001',
  product_name: '保温杯',
  on_hand: 10,
  reserved: 2,
  available: 8,
  version: 3,
}

describe('库存页面', () => {
  it('业务员可搜索和查看流水，没有补货盘点按钮', async () => {
    vi.mocked(listInventory).mockResolvedValue({ items: [stock], total: 1 })
    vi.mocked(listMovements).mockResolvedValue({ items: [], total: 0 })
    render(
      <InventoryPage
        canEdit={false}
        username="operator"
      />,
    )
    await screen.findByText('保温杯')
    expect(screen.queryByRole('button', { name: /补\s*货/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /盘\s*点/ })).toBeNull()
    fireEvent.change(screen.getByLabelText('SKU 编号'), { target: { value: 'S001' } })
    fireEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
    await waitFor(() =>
      expect(listInventory).toHaveBeenLastCalledWith(
        expect.objectContaining({ sku_code: 'S001', page: 1 }),
        expect.any(AbortSignal),
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: /流\s*水/ }))
    await waitFor(() =>
      expect(listMovements).toHaveBeenCalledWith(
        10,
        { page: 1, pageSize: 20 },
        expect.any(AbortSignal),
      ),
    )
  })
  it('超时后冻结请求，重试复用原标识和内容', async () => {
    vi.mocked(writeInventory)
      .mockRejectedValueOnce(new HttpError('timeout'))
      .mockResolvedValueOnce({
        id: 10,
        warehouse_id: 1,
        warehouse_name: '一仓',
        sku_name: '默认',
        price: 100,
        sku_id: 1,
        on_hand: 11,
        reserved: 2,
        version: 4,
        changed: true,
      })
    const success = vi.fn()
    render(
      <DictionaryFixture>
        <InventoryWriteModal
          target={{ kind: 'receipts', stock }}
          storageKey="pending-test"
          onClose={vi.fn()}
          onSuccess={success}
        />
      </DictionaryFixture>,
    )
    fireEvent.click(screen.getByRole('button', { name: '确认提交' }))
    await screen.findByRole('button', { name: '确认原操作结果' })
    await waitFor(() => expect(writeInventory).toHaveBeenCalledTimes(1))
    const first = vi.mocked(writeInventory).mock.calls[0][0]
    expect(readPending('pending-test')).toEqual(first)
    expect((screen.getByRole('spinbutton') as HTMLInputElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '确认原操作结果' }))
    await waitFor(() => expect(success).toHaveBeenCalled())
    expect(vi.mocked(writeInventory).mock.calls[1][0]).toEqual(first)
    expect(readPending('pending-test')).toBeUndefined()
  })
  it('盘点携带库存快照版本，冲突后要求刷新', async () => {
    vi.mocked(writeInventory).mockRejectedValueOnce(new HttpError('http', 409))
    render(
      <DictionaryFixture>
        <InventoryWriteModal
          target={{ kind: 'adjustments', stock }}
          storageKey="adjust-test"
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </DictionaryFixture>,
    )
    fireEvent.mouseDown(screen.getByLabelText('盘点原因分类'))
    fireEvent.click(await screen.findByText('其他盘点原因'))
    fireEvent.change(screen.getByLabelText('盘点原因'), { target: { value: '盘点' } })
    fireEvent.click(screen.getByRole('button', { name: '确认提交' }))
    await screen.findByText(/库存版本、预留数量或请求内容发生冲突/)
    expect(writeInventory).toHaveBeenCalledWith(
      expect.objectContaining({ version: 3, target_on_hand: 10, reason: '盘点' }),
    )
    expect(readPending('adjust-test')).toBeUndefined()
  })
})
