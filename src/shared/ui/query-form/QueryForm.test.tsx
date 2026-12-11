import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Form, Input } from 'antd'
import { expect, it, vi } from 'vitest'

import { i18next } from '../../i18n'
import { BaseDrawer } from '../base-drawer/BaseDrawer'
import { QueryForm } from './QueryForm'
import type { FormColumn } from '../form-fields/form-field-types'

/** 固定字段占位，使折叠边界不依赖 jsdom 的实际测量。 */
const columns: FormColumn<Record<string, string>>[] = Array.from({ length: 4 }, (_, index) => ({
  key: `field${index}`,
  label: `条件${index}`,
  element: <Input />,
  colProps: { span: 12 },
}))

it('超出两行仅隐藏不卸载，收起值参与查询，操作区使用原生 offset', async () => {
  const search = vi.fn()
  const view = render(
    <QueryForm
      columns={columns}
      onSearch={search}
      grid={{ actionSpan: 12 }}
    />,
  )
  const last = screen.getByLabelText('条件3') as HTMLInputElement
  expect(last.closest('[data-query-field]')?.getAttribute('style')).toContain('display: none')
  fireEvent.click(screen.getByRole('button', { name: '展开' }))
  fireEvent.change(last, { target: { value: '隐藏条件' } })
  fireEvent.click(screen.getByRole('button', { name: '收起' }))
  expect(last.isConnected).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: '查询' }))
  await waitFor(() =>
    expect(search).toHaveBeenCalledWith(expect.objectContaining({ field3: '隐藏条件' })),
  )
  // 原生 Col 不为零偏移生成类名；条件减少后应得到正偏移并保持靠右。
  expect(view.container.querySelector('[data-query-actions]')?.className).not.toMatch(
    /ant-col-offset-/,
  )
  view.rerender(
    <QueryForm
      columns={[{ ...columns[0], colProps: { span: 6 } }]}
      grid={{ actionSpan: 12 }}
    />,
  )
  expect(view.container.querySelector('[data-query-actions]')?.className).toContain(
    'ant-col-offset-6',
  )
  expect(view.container.querySelector('[data-page-dirty]')).toBeNull()
})

it('重置初始值只查询一次，关闭 searchOnReset 时只通知重置', async () => {
  const search = vi.fn(),
    reset = vi.fn()
  const props = {
    columns: columns.slice(0, 1),
    initialValues: { field0: '默认' },
    onSearch: search,
    onReset: reset,
  }
  const view = render(<QueryForm {...props} />)
  fireEvent.change(screen.getByLabelText('条件0'), { target: { value: '修改' } })
  fireEvent.click(screen.getByRole('button', { name: /重置/ }))
  await waitFor(() => expect(search).toHaveBeenCalledTimes(1))
  expect(search).toHaveBeenLastCalledWith({ field0: '默认' })
  expect(reset).toHaveBeenCalledTimes(1)
  view.rerender(
    <QueryForm
      {...props}
      searchOnReset={false}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: /重置/ }))
  expect(reset).toHaveBeenCalledTimes(2)
  expect(search).toHaveBeenCalledTimes(1)
})

it('折叠字段校验失败自动展开并保留所有输入', async () => {
  const search = vi.fn()
  render(
    <QueryForm
      columns={columns.map((column, index) =>
        index === 3
          ? {
              ...column,
              rules: [{ required: true, message: '隐藏字段必填' }],
            }
          : column,
      )}
      onSearch={search}
      grid={{ actionSpan: 12 }}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: '查询' }))
  await screen.findByText('隐藏字段必填')
  expect(screen.getByRole('button', { name: '收起' })).toBeTruthy()
  expect(
    screen.getByLabelText('条件3').closest('[data-query-field]')?.getAttribute('style') ?? '',
  ).not.toContain('display: none')
  expect(search).not.toHaveBeenCalled()
})

it('在抽屉中查询按钮保留在查询区，外部实例可提交，语言切换不清空草稿', async () => {
  const search = vi.fn()
  function Page() {
    const [form] = Form.useForm<Record<string, string>>()
    return (
      <BaseDrawer
        open
        title="选择数据"
        mode="view"
      >
        <QueryForm
          form={form}
          columns={columns.slice(0, 1)}
          onSearch={search}
        />
      </BaseDrawer>
    )
  }
  render(<Page />)
  fireEvent.change(await screen.findByLabelText('条件0'), { target: { value: '保留' } })
  expect(screen.getByRole('button', { name: '查询' }).closest('form')).not.toBeNull()
  await act(async () => {
    await i18next.changeLanguage('en-US')
  })
  expect((screen.getByLabelText('条件0') as HTMLInputElement).value).toBe('保留')
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() => expect(search).toHaveBeenCalledWith({ field0: '保留' }))
})

it('容器缩小时重排栅格，零宽隐藏不覆盖有效布局，恢复后重新测量', async () => {
  // 模拟浏览器宽度通知，不依赖全局固定断点。
  let resize = () => {}
  const observer = globalThis.ResizeObserver
  globalThis.ResizeObserver = class {
    constructor(callback: ResizeObserverCallback) {
      resize = () => callback([], this)
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  let width = 1400
  const rect = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      return {
        width: this.tagName === 'DIV' && this.className === 'min-w-0' ? width : 260,
        height: 32,
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: width,
        bottom: 32,
        toJSON() {},
      }
    })
  try {
    const view = render(
      <QueryForm columns={columns.map((column) => ({ ...column, colProps: undefined }))} />,
    )
    const col = () => view.container.querySelector('.ant-col')
    await waitFor(() => expect(col()?.className).toContain('ant-col-6'))
    width = 400
    act(() => resize())
    expect(col()?.className).toContain('ant-col-24')
    width = 0
    act(() => resize())
    expect(col()?.className).toContain('ant-col-24')
    width = 1400
    act(() => resize())
    expect(col()?.className).toContain('ant-col-6')
  } finally {
    rect.mockRestore()
    globalThis.ResizeObserver = observer
  }
})
