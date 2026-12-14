import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Input } from 'antd'
import { Activity } from 'react'
import type { TableProps } from 'antd'
import { expect, it, vi } from 'vitest'

import { UserScopeContext } from '../../hooks/user-scope'
import { PageLifecycleContext } from '../../hooks/page-lifecycle'
import { SearchTable } from './SearchTable'
import { applyColumnSettings, columnChoices, normalizeHiddenKeys } from './table-columns'
import { readSettings, settingsKey } from './table-settings-storage'

/** 测试使用服务端数据，不在组件内执行请求。 */
const columns: NonNullable<TableProps<{ id: number; name: string }>['columns']> = [
  { key: 'id', title: '编号', dataIndex: 'id' },
  { key: 'name', title: '名称', dataIndex: 'name' },
  { key: 'actions', title: '操作', fixed: 'right', render: () => '详情' },
]
const rows = [{ id: 1, name: '商品甲' }]

it('业务节点各自占位，无头部时不生成工具栏，card/plain 切换保留查询输入', async () => {
  const page = (plain: boolean) => (
    <SearchTable
      columns={columns}
      dataSource={rows}
      rowKey="id"
      pagination={false}
      container={plain ? 'plain' : 'card'}
      options={false}
      header={{
        content: <span>当前仓库</span>,
        actions: <button>业务按钮</button>,
        extra: <button>自定义工具</button>,
      }}
      searchColumns={[{ key: 'keyword', label: '查询名称', element: <Input /> }]}
    />
  )
  const view = render(page(false))
  expect(screen.getByText('当前仓库')).toBeTruthy()
  expect(screen.getByRole('button', { name: '业务按钮' })).toBeTruthy()
  fireEvent.change(screen.getByLabelText('查询名称'), { target: { value: '保留' } })
  view.rerender(page(true))
  expect((screen.getByLabelText('查询名称') as HTMLInputElement).value).toBe('保留')
  view.rerender(
    <SearchTable
      columns={columns}
      dataSource={rows}
      rowKey="id"
      pagination={false}
      header={false}
    />,
  )
  expect(view.container.querySelector('[data-table-header]')).toBeNull()
})

it('分页、排序与表头筛选分别只通知一次，筛选不重复触发分页回调', async () => {
  const paginate = vi.fn(),
    change = vi.fn()
  render(
    <SearchTable
      rowKey="id"
      dataSource={rows}
      header={false}
      columns={[
        {
          key: 'name',
          title: '名称',
          dataIndex: 'name',
          sorter: true,
          filters: [{ text: '甲', value: 'a' }],
        },
      ]}
      pagination={{ current: 2, pageSize: 10, total: 40, onChange: paginate }}
      onTableChange={change}
    />,
  )
  await userEvent.click(within(screen.getByTitle('3')).getByRole('button'))
  await waitFor(() => expect(paginate).toHaveBeenCalledExactlyOnceWith(3, 10))
  expect(change).not.toHaveBeenCalled()
  await userEvent.click(screen.getByText('名称'))
  await waitFor(() => expect(change).toHaveBeenCalledTimes(1))
  expect(paginate).toHaveBeenCalledTimes(1)
  await userEvent.click(screen.getByRole('button', { name: /filter/ }))
  await userEvent.click(await screen.findByText('甲'))
  await userEvent.click(screen.getByRole('button', { name: /OK|确.*定/ }))
  await waitFor(() => expect(change).toHaveBeenCalledTimes(2))
  expect(paginate).toHaveBeenCalledTimes(1)
})

it('列显示立即应用、操作列锁定，偏好按账号表格隔离且卸载后恢复', async () => {
  const page = (scope: string) => (
    <UserScopeContext value={scope}>
      <SearchTable
        tableKey="products"
        rowKey="id"
        columns={columns}
        dataSource={rows}
        pagination={false}
        options={{ columnSettings: true }}
      />
    </UserScopeContext>
  )
  const view = render(page('alice'))
  await userEvent.click(screen.getByRole('button', { name: '列显示' }))
  expect((screen.getByRole('checkbox', { name: /操作/ }) as HTMLInputElement).disabled).toBe(true)
  await userEvent.click(screen.getByRole('checkbox', { name: '名称' }))
  expect(screen.queryByRole('columnheader', { name: '名称' })).toBeNull()
  expect(readSettings(settingsKey('alice', 'products')).hiddenKeys).toEqual(['name'])
  view.rerender(page('bob'))
  await waitFor(() => expect(screen.getByRole('columnheader', { name: '名称' })).toBeTruthy())
  view.unmount()
  render(page('alice'))
  expect(screen.queryByRole('columnheader', { name: '名称' })).toBeNull()
})

it('密度切换不触发刷新，隐藏页关闭工具弹层，恢复后保留密度', async () => {
  const refresh = vi.fn()
  const page = (active: boolean) => (
    <PageLifecycleContext value={{ active }}>
      <SearchTable
        rowKey="id"
        columns={columns}
        dataSource={rows}
        pagination={false}
        onRefresh={refresh}
      />
    </PageLifecycleContext>
  )
  const view = render(page(true))
  await userEvent.click(screen.getByRole('button', { name: '列表密度' }))
  await userEvent.click(await screen.findByText('紧凑'))
  expect(view.container.querySelector('.ant-table-small')).not.toBeNull()
  expect(refresh).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: '列表密度' }))
  view.rerender(page(false))
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  view.rerender(page(true))
  expect(view.container.querySelector('.ant-table-small')).not.toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '刷新' }))
  expect(refresh).toHaveBeenCalledTimes(1)
})

it('读取失败保留旧数据，后台更新不清空行，空错误不伪装成暂无数据', async () => {
  const refresh = vi.fn()
  const props = { columns, rowKey: 'id', pagination: false as const, onRefresh: refresh }
  const view = render(
    <SearchTable
      {...props}
      dataSource={rows}
      loading
      error="读取失败"
    />,
  )
  expect(screen.getByText('商品甲')).toBeTruthy()
  expect(screen.getByRole('status').textContent).toContain('正在更新数据')
  expect((screen.getByRole('button', { name: '刷新' }) as HTMLButtonElement).disabled).toBe(true)
  view.rerender(
    <SearchTable
      {...props}
      dataSource={[]}
      error="读取失败"
    />,
  )
  expect(screen.getByText('数据加载失败')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '重试' }))
  expect(refresh).toHaveBeenCalledTimes(1)
})

it('分组列过滤保留结构，旧偏好不恢复权限隐藏列、不隐藏全部数据列', () => {
  expect(
    columnChoices(
      columns.map((column) => ({ ...column, fixed: undefined })),
      [],
      {},
    ).find((column) => column.key === 'actions')?.required,
  ).toBe(true)
  const grouped: typeof columns = [
    { key: 'group', title: '分组', children: columns },
    { key: 'secret', title: '保密', hidden: true },
  ]
  const choices = columnChoices(grouped, [], {})
  expect(choices.map((item) => item.key)).toEqual(['id', 'name', 'actions'])
  const hidden = normalizeHiddenKeys(choices, ['id', 'name', 'actions', 'unknown'])
  expect(hidden).toEqual(['name'])
  const result = applyColumnSettings(grouped, choices, hidden)
  expect('children' in result[0] && result[0].children.map((column) => column.key)).toEqual([
    'id',
    'actions',
  ])
  expect(result[1].hidden).toBe(true)
})

it('损坏或被禁用的存储降级内存，不访问其他账号数据', () => {
  sessionStorage.setItem(settingsKey('alice', 'products')!, '{broken')
  expect(readSettings(settingsKey('alice', 'products'))).toEqual({ size: 'middle', hiddenKeys: [] })
  const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('disabled')
  })
  try {
    expect(readSettings('disabled').size).toBe('middle')
  } finally {
    spy.mockRestore()
  }
})

it('Activity 隐藏恢复不重置无 tableKey 的内存密度，整体重置恢复初始设置', async () => {
  const page = (active: boolean) => (
    <Activity mode={active ? 'visible' : 'hidden'}>
      <SearchTable
        rowKey="id"
        columns={columns}
        dataSource={rows}
        pagination={false}
        defaultSize="large"
      />
    </Activity>
  )
  const view = render(page(true))
  await userEvent.click(screen.getByRole('button', { name: '列表密度' }))
  await userEvent.click(await screen.findByText('紧凑'))
  view.rerender(page(false))
  view.rerender(page(true))
  expect(view.container.querySelector('.ant-table-small')).not.toBeNull()
  await userEvent.click(screen.getByRole('button', { name: '列表密度' }))
  await userEvent.click(await screen.findByText('重置表格设置'))
  expect(view.container.querySelector('.ant-table-small')).toBeNull()
})
