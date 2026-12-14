import { renderWithAccess as render } from '../../../tests/access-fixtures'
import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'

import { getExternalOrder, getResolutionPreview } from '../channels/api/channel-api'
import { HttpError } from '../../shared/api/http-client'
import { ORDER_DETAIL } from '../../../tests/fixtures/order'

import type * as MockedModule from './api/import-api'
import { ImportsPage } from './pages/ImportsPage'
import { getImportItem, listImportItems, listJobs, writeImport } from './api/import-api'

vi.mock('./api/import-api', async (original) => ({
  ...(await original<typeof MockedModule>()),
  getImportItem: vi.fn(),
  listImportItems: vi.fn(),
  listJobs: vi.fn(),
  writeImport: vi.fn(),
}))
vi.mock('../channels/api/channel-api', () => ({
  storeOptions: vi
    .fn()
    .mockResolvedValue([{ id: 1, name: '演示店铺', warehouse_name: '一仓', status: 'active' }]),
  getExternalOrder: vi.fn(),
  getResolutionPreview: vi.fn(),
}))

/** 业务阻塞输入有有效原解析，可进行原计划重试或显式重新解析。 */
const item = {
  id: 9,
  job_id: 3,
  store_id: 1,
  store_name: '演示店铺',
  external_order_id: 11,
  external_order_no: 'EXT-9',
  order_id: null,
  resolution_id: 22,
  status: 'blocked' as const,
  round_number: 1,
  attempt_count: 1,
  failure: {
    code: 'insufficient_stock',
    category: 'business',
    message: '库存不足',
    stage: 'order_creation',
    retryable: true,
    needs_resolution: false,
  },
  next_run_at: '2026-12-10T00:00:00Z',
  lease_expires_at: null,
}
const resolution = {
  id: 0,
  external_order_id: 11,
  version: 2,
  warehouse_id: 2,
  store_version: 4,
  plan: {
    source: 'channel' as const,
    warehouse_id: 2,
    customer_reference: '',
    remark: '',
    recipient: ORDER_DETAIL.recipient,
    items: [{ sku_id: 42, quantity: 2, price: 100 }],
  },
  mappings: [{ external_sku_code: 'EXT-SKU', mapping_id: 30, mapping_version: 2, sku_id: 42 }],
  actor_key: '',
  reason: '',
  created_at: '',
}
beforeEach(() => {
  sessionStorage.clear()
  vi.clearAllMocks()
  vi.mocked(listJobs).mockResolvedValue({ items: [], total: 0 })
  vi.mocked(listImportItems).mockResolvedValue({ items: [item], total: 1 })
  vi.mocked(getImportItem).mockResolvedValue({
    ...item,
    observed_payload: {},
    attempts: [],
    actions: [],
  })
  vi.mocked(getResolutionPreview).mockResolvedValue({
    current_resolution_id: 22,
    preview_hash: 'a'.repeat(64),
    resolution,
  })
  vi.mocked(getExternalOrder).mockResolvedValue({
    id: 11,
    store_id: 1,
    external_order_no: 'EXT-9',
    order_id: null,
    raw_payload: {},
    normalized_payload: {},
    current_resolution: { ...resolution, id: 22, version: 1, warehouse_id: 1 },
    created_at: '2026-12-10T00:00:00Z',
  })
})

it('标签栏右侧紧凑按钮在切换分组后仍可使用，导入入口沿用业务约束', async () => {
  render(<ImportsPage username="admin" />)
  const actions = within(document.querySelector('[data-import-actions]') as HTMLElement)
  expect(document.querySelector('[data-import-actions]')?.closest('.ant-tabs-nav')).not.toBeNull()
  expect(actions.getByRole('button', { name: '下载样例' })).toBeTruthy()
  await waitFor(() =>
    expect((actions.getByRole('button', { name: '导入 JSON' }) as HTMLButtonElement).disabled).toBe(
      false,
    ),
  )
  fireEvent.click(screen.getByRole('tab', { name: '全部导入项 / 异常定位' }))
  fireEvent.click(actions.getByRole('button', { name: '导入 JSON' }))
  expect(await screen.findByRole('dialog')).toBeTruthy()
  expect(within(screen.getByRole('dialog')).getByLabelText('JSON 内容')).toBeTruthy()
})

it('未知导入结果恢复原请求，不产生第二个任务请求号', async () => {
  const input = {
    kind: 'submit',
    body: { request_id: 'saved-import', store_id: 1, filename: 'demo.json', orders: [{}] },
  }
  sessionStorage.setItem('liteoms.imports.v1:admin', JSON.stringify(input))
  vi.mocked(writeImport)
    .mockRejectedValueOnce(new HttpError('timeout'))
    .mockResolvedValueOnce({ kind: 'submit', id: 3 })
  render(<ImportsPage username="admin" />)
  fireEvent.click(screen.getByRole('button', { name: '确认原操作结果' }))
  await waitFor(() => expect(writeImport).toHaveBeenCalledTimes(1))
  await waitFor(() =>
    expect(
      (screen.getByRole('button', { name: '确认原操作结果' }) as HTMLButtonElement).disabled,
    ).toBe(false),
  )
  fireEvent.click(screen.getByRole('button', { name: '确认原操作结果' }))
  await waitFor(() => expect(writeImport).toHaveBeenCalledTimes(2))
  expect(vi.mocked(writeImport).mock.calls[0][0]).toEqual(input)
  expect(vi.mocked(writeImport).mock.calls[1][0]).toEqual(input)
  await waitFor(() => expect(sessionStorage.getItem('liteoms.imports.v1:admin')).toBeNull())
})

it('重新解析先展示新旧计划，再提交原因、原解析 ID 和配置指纹', async () => {
  vi.mocked(writeImport).mockResolvedValue({
    kind: 'reparse',
    item_id: 9,
    round_number: 2,
    resolution_id: 23,
    status: 'pending',
  })
  render(<ImportsPage username="admin" />)
  fireEvent.click(screen.getByRole('tab', { name: '全部导入项 / 异常定位' }))
  fireEvent.click(await screen.findByRole('button', { name: '详情 / 处理' }))
  fireEvent.click(await screen.findByRole('button', { name: '预览并重新解析' }))
  await screen.findByText('本次新解析')
  const dialogs = screen.getAllByRole('dialog')
  const recovery = within(dialogs[dialogs.length - 1])
  fireEvent.change(recovery.getByLabelText('处理原因'), { target: { value: '改为二仓履约' } })
  fireEvent.click(recovery.getByRole('button', { name: '保存' }))
  await waitFor(() =>
    expect(writeImport).toHaveBeenCalledWith({
      kind: 'reparse',
      itemId: 9,
      body: {
        request_id: expect.any(String),
        reason: '改为二仓履约',
        expected_resolution_id: 22,
        preview_hash: 'a'.repeat(64),
      },
    }),
  )
})

it('已过期执行项可沿用有效原解析恢复，提交不包含新配置', async () => {
  vi.mocked(getImportItem).mockResolvedValue({
    ...item,
    status: 'processing',
    lease_expires_at: '2020-01-01T00:00:00Z',
    failure: {
      code: '',
      category: '',
      message: '',
      stage: '',
      retryable: false,
      needs_resolution: false,
    },
    observed_payload: {},
    attempts: [],
    actions: [],
  })
  vi.mocked(writeImport).mockResolvedValue({
    kind: 'retry',
    item_id: 9,
    round_number: 2,
    resolution_id: 22,
    status: 'pending',
  })
  render(<ImportsPage username="admin" />)
  fireEvent.click(screen.getByRole('tab', { name: '全部导入项 / 异常定位' }))
  fireEvent.click(await screen.findByRole('button', { name: '详情 / 处理' }))
  fireEvent.click(await screen.findByRole('button', { name: '原解析重试' }))
  const dialogs = screen.getAllByRole('dialog')
  const recovery = within(dialogs[dialogs.length - 1])
  fireEvent.change(recovery.getByLabelText('处理原因'), { target: { value: '恢复过期执行' } })
  fireEvent.click(recovery.getByRole('button', { name: '保存' }))
  await waitFor(() =>
    expect(writeImport).toHaveBeenCalledWith({
      kind: 'retry',
      itemId: 9,
      body: {
        request_id: expect.any(String),
        reason: '恢复过期执行',
        expected_resolution_id: null,
        preview_hash: '',
      },
    }),
  )
  expect(getResolutionPreview).not.toHaveBeenCalled()
})
