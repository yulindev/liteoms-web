import { Input } from 'antd'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { SchemaForm } from './SchemaForm'
import { SearchTable } from './SearchTable'

describe('公共配置组件', () => {
  it('表单阻止空值提交并通过回调交出有效数据', async () => {
    const submit = vi.fn()
    render(<SchemaForm<{ name: string }> columns={[{
      key: 'name', label: '名称', element: <Input />, rules: [{ required: true, message: '名称必填' }],
    }]} onFinish={submit} />)
    fireEvent.click(screen.getByRole('button', { name: '提 交' }))
    await screen.findByText('名称必填')
    expect(submit).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('名称'), { target: { value: '测试商品' } })
    fireEvent.click(screen.getByRole('button', { name: '提 交' }))
    await waitFor(() => expect(submit).toHaveBeenCalledWith({ name: '测试商品' }))
  })
  it('表格搜索重置和分页只触发外部回调', async () => {
    const search = vi.fn(), reset = vi.fn(), paginate = vi.fn()
    render(<SearchTable<{ id: number }, { keyword: string }> columns={[{ title: 'ID', dataIndex: 'id' }]}
      rowKey="id" dataSource={[{ id: 1 }]} loading={false} page={1} pageSize={20} total={40}
      onPageChange={paginate} onSearch={search} onReset={reset}
      searchColumns={[{ key: 'keyword', label: '关键词', element: <Input /> }]} />)
    fireEvent.change(screen.getByLabelText('关键词'), { target: { value: '杯子' } })
    fireEvent.click(screen.getByRole('button', { name: '查 询' }))
    await waitFor(() => expect(search).toHaveBeenCalledWith({ keyword: '杯子' }))
    fireEvent.click(screen.getByRole('button', { name: '重 置' }))
    expect(reset).toHaveBeenCalledTimes(1)
    expect((screen.getByLabelText('关键词') as HTMLInputElement).value).toBe('')
    await userEvent.click(within(screen.getByTitle('2')).getByRole('button'))
    await waitFor(() => expect(paginate).toHaveBeenCalledWith(2, 20))
  })
})
