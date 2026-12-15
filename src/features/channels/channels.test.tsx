import { renderWithAccess as render } from '../../../tests/access-fixtures'
import { StrictMode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'

import { HttpError } from '../../shared/api/http-client'

import { ChannelStoresPage } from './pages/ChannelStoresPage'
import { listStores, saveStore, listMappings } from './api/channel-api'

vi.mock('./api/channel-api', () => ({
  listStores: vi.fn(),
  saveStore: vi.fn(),
  listMappings: vi.fn(),
  saveMapping: vi.fn(),
}))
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
    .mockResolvedValue([{ id: 7, code: 'W7', name: '测试仓', status: 'active', is_default: true }]),
}))
beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listStores).mockResolvedValue({
    items: [
      {
        id: 3,
        code: 'MOCK3',
        name: '演示店铺',
        channel_type: 'mock',
        status: 'active',
        warehouse_id: 7,
        warehouse_name: '测试仓',
        version: 4,
      },
    ],
    total: 1,
  })
  vi.mocked(listMappings).mockResolvedValue({ items: [], total: 0 })
})

it('严格模式回填店铺，失败保留修改，保存绑定原版本', async () => {
  vi.mocked(saveStore)
    .mockRejectedValueOnce(new HttpError('http', 409, 'configuration_version_conflict'))
    .mockResolvedValueOnce(undefined)
  render(
    <StrictMode>
      <ChannelStoresPage />
    </StrictMode>,
  )
  fireEvent.click(await screen.findByRole('button', { name: /编\s*辑/ }))
  const dialog = within(screen.getByRole('dialog'))
  expect((dialog.getByLabelText('店铺编码') as HTMLInputElement).value).toBe('MOCK3')
  expect((dialog.getByLabelText('店铺编码') as HTMLInputElement).disabled).toBe(true)
  fireEvent.change(dialog.getByLabelText('店铺名称'), { target: { value: '修改店铺' } })
  fireEvent.click(dialog.getByRole('button', { name: '保存' }))
  await dialog.findByText('配置版本已变化，请关闭编辑框并重新读取。')
  expect((dialog.getByLabelText('店铺名称') as HTMLInputElement).value).toBe('修改店铺')
  expect(saveStore).toHaveBeenLastCalledWith(
    expect.objectContaining({
      code: 'MOCK3',
      name: '修改店铺',
      warehouse_id: 7,
      expected_version: 4,
    }),
    3,
  )
  fireEvent.click(dialog.getByRole('button', { name: '保存' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})
