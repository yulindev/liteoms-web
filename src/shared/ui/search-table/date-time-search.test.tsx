import { DatePicker, Input } from 'antd'
import dayjs from 'dayjs'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import type { Dayjs } from 'dayjs'

import { SearchTable } from './SearchTable'

it('原生区间控件保留完整区间值，重置后清空两个端点', async () => {
  const search = vi.fn()
  render(
    <SearchTable<{ id: number }, { created_range?: [Dayjs, Dayjs] }>
      rowKey="id"
      dataSource={[]}
      total={0}
      page={1}
      pageSize={20}
      loading={false}
      onPageChange={vi.fn()}
      columns={[]}
      onSearch={search}
      searchColumns={[
        {
          key: 'created_range',
          label: '创建时间区间',
          element: (
            <DatePicker.RangePicker
              showTime
              format="YYYY-MM-DD HH:mm:ss"
              placeholder={['开始时间', '截止时间']}
            />
          ),
        },
      ]}
    />,
  )
  const start = screen.getByPlaceholderText('开始时间') as HTMLInputElement
  const end = screen.getByPlaceholderText('截止时间') as HTMLInputElement
  await userEvent.click(start)
  fireEvent.change(start, { target: { value: '2026-12-10 08:30:00' } })
  fireEvent.keyDown(start, { key: 'Tab', code: 'Tab' })
  await userEvent.click(end)
  fireEvent.change(end, { target: { value: '2026-12-11 09:00:00' } })
  fireEvent.keyDown(end, { key: 'Enter', code: 'Enter' })
  await userEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
  await waitFor(() =>
    expect(search).toHaveBeenLastCalledWith({
      created_range: [dayjs('2026-12-10 08:30:00'), dayjs('2026-12-11 09:00:00')],
    }),
  )
  await userEvent.click(screen.getByRole('button', { name: /重\s*置/ }))
  expect((screen.getByPlaceholderText('开始时间') as HTMLInputElement).value).toBe('')
  expect((screen.getByPlaceholderText('截止时间') as HTMLInputElement).value).toBe('')
})

it('栅格搜索保留字段绑定和校验，并支持单字段跨列配置', async () => {
  const search = vi.fn()
  render(
    <SearchTable<{ id: number }, { name: string }>
      rowKey="id"
      dataSource={[]}
      total={0}
      page={1}
      pageSize={20}
      loading={false}
      onPageChange={vi.fn()}
      columns={[]}
      onSearch={search}
      searchColumns={[
        {
          key: 'name',
          label: '商品关键词',
          element: <Input />,
          colProps: { lg: 16 },
          rules: [{ max: 3, message: '最多三字' }],
        },
      ]}
    />,
  )
  fireEvent.change(screen.getByLabelText('商品关键词'), { target: { value: '超过三个字' } })
  await userEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
  await screen.findByText('最多三字')
  expect(search).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('商品关键词'), { target: { value: '保温杯' } })
  await userEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
  await waitFor(() => expect(search).toHaveBeenCalledWith({ name: '保温杯' }))
})
