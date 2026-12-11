import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { WarehousesPage } from './pages/WarehousesPage'
import { listWarehouses, saveWarehouse } from './api/warehouse-api'

vi.mock('./api/warehouse-api', () => ({
  listWarehouses: vi.fn(),
  saveWarehouse: vi.fn(),
  setWarehouseStatus: vi.fn(),
  setDefaultWarehouse: vi.fn(),
}))
beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listWarehouses).mockResolvedValue({
    items: [{ id: 1, code: 'W1', name: '一仓', status: 'active', is_default: true }],
    total: 1,
  })
})
describe('仓库管理', () => {
  it('只读账号可查询仓库，没有维护按钮', async () => {
    render(<WarehousesPage canEdit={false} />)
    await screen.findByText('一仓')
    expect(screen.queryByRole('button', { name: '新增仓库' })).toBeNull()
    expect(screen.queryByRole('button', { name: /编\s*辑/ })).toBeNull()
  })
  it('默认仓库禁用停用入口，新增仓库使用配置表单', async () => {
    vi.mocked(saveWarehouse).mockResolvedValue(undefined)
    render(<WarehousesPage canEdit />)
    await screen.findByText('一仓')
    expect((screen.getByRole('button', { name: /停\s*用/ }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    fireEvent.click(screen.getByRole('button', { name: '新增仓库' }))
    fireEvent.change(screen.getByLabelText('仓库编码'), { target: { value: 'W2' } })
    fireEvent.change(screen.getByLabelText('仓库名称'), { target: { value: '二仓' } })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /提\s*交/ }))
    await waitFor(() =>
      expect(saveWarehouse).toHaveBeenCalledWith({ code: 'W2', name: '二仓' }, undefined),
    )
  })
})
