import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { ConfigProvider } from 'antd'

import { DictionaryFixture } from '../../../tests/fixtures/dictionaries'

import type * as MockedModule from './api/dictionary-api'
import { DictionaryPage } from './pages/DictionaryPage'
import { listDictionaries, getDictionary, writeDictionary } from './api/dictionary-api'
import type { DictionaryRecord } from './api/dictionary-api'

vi.mock('./api/dictionary-api', async (original) => ({
  ...(await original<typeof MockedModule>()),
  listDictionaries: vi.fn(),
  getDictionary: vi.fn(),
  writeDictionary: vi.fn(),
}))
/** 管理资料故意包含快照中没有的类型，用来验证管理界面不依赖业务缓存。 */
const type: DictionaryRecord = {
  id: 12,
  code: 'custom_type',
  name: '管理测试类型',
  description: '管理说明',
  source: 'custom',
  status: 'active',
  sort_order: 0,
  version: 2,
  created_at: '2026-12-11T00:00:00Z',
  updated_at: '2026-12-11T00:00:00Z',
  capabilities: { can_edit: true, can_change_status: true },
}
const item: DictionaryRecord = {
  ...type,
  id: 21,
  type_id: 12,
  code: 'test_item',
  label: '管理选项',
  name: undefined,
  source: undefined,
}
beforeEach(() => {
  vi.mocked(listDictionaries).mockReset()
  vi.mocked(getDictionary).mockReset()
  vi.mocked(writeDictionary).mockReset()
  vi.mocked(listDictionaries).mockImplementation(async (_query, _signal, parent) => ({
    items: parent ? [item] : [type],
    total: 1,
  }))
  vi.mocked(getDictionary).mockImplementation(async (_id, _signal, parent) =>
    parent ? item : type,
  )
})
function mount(path = '/dictionaries?type_id=12') {
  return render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <DictionaryFixture>
        <MemoryRouter initialEntries={[path]}>
          <DictionaryPage username="admin" />
        </MemoryRouter>
      </DictionaryFixture>
    </ConfigProvider>,
  )
}
it('左右管理独立查询，左侧筛选不清空右侧类型', async () => {
  mount()
  await screen.findByText('管理选项')
  fireEvent.change(screen.getByLabelText('类型名称 / 编码'), { target: { value: '不匹配' } })
  const left = within(screen.getByLabelText('类型名称 / 编码').closest('.ant-card')!)
  vi.mocked(listDictionaries).mockImplementation(async (_query, _signal, parent) => ({
    items: parent ? [item] : [],
    total: parent ? 1 : 0,
  }))
  fireEvent.click(left.getByRole('button', { name: /查\s*询/ }))
  await screen.findByText('当前类型不在当前列表中，右侧仍保持该类型。')
  expect(screen.getByText('管理选项')).toBeTruthy()
})
it('字典项编辑重新获取版本，不发送只读编码，结果未知时持久化原请求', async () => {
  vi.mocked(writeDictionary).mockRejectedValueOnce(new Error('offline'))
  mount()
  await screen.findByText('管理选项')
  fireEvent.click(screen.getByRole('button', { name: /^编辑$/ }))
  const modal = within(await screen.findByRole('dialog'))
  const name = await modal.findByLabelText('选项名称')
  expect((modal.getByLabelText('编码') as HTMLInputElement).disabled).toBe(true)
  fireEvent.change(name, { target: { value: '保留的修改' } })
  fireEvent.click(modal.getByRole('button', { name: /保\s*存/ }))
  await waitFor(() => expect(writeDictionary).toHaveBeenCalled())
  expect(writeDictionary).toHaveBeenCalledWith(
    expect.objectContaining({
      kind: 'item',
      id: 21,
      typeId: 12,
      body: expect.objectContaining({ expected_version: 2, label: '保留的修改' }),
    }),
  )
  expect(vi.mocked(writeDictionary).mock.calls[0][0].body.code).toBeUndefined()
  await screen.findByText('有一笔字典操作结果待确认')
  expect(
    JSON.parse(sessionStorage.getItem('liteoms.dictionaries.requests.v1:admin')!).body.label,
  ).toBe('保留的修改')
})
it('停用类型先确认，管理保存成功后同步业务快照', async () => {
  vi.mocked(writeDictionary).mockResolvedValue({
    type: { ...type, status: 'inactive', version: 3 },
    dataset_id: 'test',
    dictionary_revision: '3',
  })
  mount()
  await screen.findByText('管理选项')
  const summary = screen.getByText('管理说明', { selector: 'p' }).closest('.ant-card')!
  fireEvent.click(within(summary as HTMLElement).getByRole('button', { name: /停\s*用/ }))
  await screen.findByText('新业务不能使用该类型，历史记录不受影响。')
  expect(writeDictionary).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'OK' }))
  await waitFor(() =>
    expect(writeDictionary).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'type',
        id: 12,
        statusOnly: true,
        body: expect.objectContaining({ status: 'inactive', expected_version: 2 }),
      }),
    ),
  )
  await screen.findByText(/字典修改已保存/)
})
