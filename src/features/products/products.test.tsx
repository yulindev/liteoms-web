import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProductsPage } from './pages/ProductsPage'
import { createProduct, listProducts, setProductStatus, updateProduct } from './api/product-api'
import type { Product } from './api/product-api'
import { HttpError } from '../../shared/api/http-client'

vi.mock('./api/product-api', () => ({ createProduct: vi.fn(), listProducts: vi.fn(), setProductStatus: vi.fn(), updateProduct: vi.fn() }))
/** 固定商品用来验证配置表单回填、禁用编号和列表过滤。 */
const product: Product = { id: 1, product_code: 'P1', name: '保温杯', description: '描述', status: 'active', sku_code: 'S1', price: 2500 }
beforeEach(() => { vi.resetAllMocks(); vi.mocked(listProducts).mockResolvedValue({ items: [product], total: 21 }) })

describe('商品公共组件接入', () => {
  it('搜索、分页和重置保留接口参数约定', async () => {
    render(<ProductsPage canEdit={false} />)
    await screen.findByText('保温杯')
    fireEvent.change(screen.getByLabelText('商品名称'), { target: { value: '杯' } })
    fireEvent.click(screen.getByRole('button', { name: '查 询' }))
    await waitFor(() => expect(listProducts).toHaveBeenLastCalledWith(1, 20, '杯', '', expect.any(AbortSignal)))
    await userEvent.click(within(screen.getByTitle('2')).getByRole('button'))
    await waitFor(() => expect(listProducts).toHaveBeenLastCalledWith(2, 20, '杯', '', expect.any(AbortSignal)))
    fireEvent.click(screen.getByRole('button', { name: '重 置' }))
    await waitFor(() => expect(listProducts).toHaveBeenLastCalledWith(1, 20, '', '', expect.any(AbortSignal)))
    expect(screen.queryByRole('button', { name: '新建商品' })).toBeNull()
  })
  it('编辑失败保留输入，重新打开新建清空旧值并验证必填', async () => {
    vi.mocked(updateProduct).mockRejectedValueOnce(new HttpError('network')).mockResolvedValueOnce(undefined)
    vi.mocked(createProduct).mockResolvedValue(undefined)
    render(<ProductsPage canEdit />)
    await screen.findByText('保温杯')
    fireEvent.click(screen.getByRole('button', { name: '编 辑' }))
    let dialog = within(await screen.findByRole('dialog'))
    expect((dialog.getByLabelText('商品编号') as HTMLInputElement).disabled).toBe(true)
    expect((dialog.getByLabelText('默认 SKU 编号') as HTMLInputElement).disabled).toBe(true)
    fireEvent.change(dialog.getByLabelText('商品名称'), { target: { value: '新杯子' } })
    fireEvent.click(dialog.getByRole('button', { name: 'OK' }))
    await dialog.findByText('网络连接失败，请检查连接。')
    expect((dialog.getByLabelText('商品名称') as HTMLInputElement).value).toBe('新杯子')
    fireEvent.click(dialog.getByRole('button', { name: 'OK' }))
    await waitFor(() => expect(updateProduct).toHaveBeenLastCalledWith(1, { product_code: 'P1', name: '新杯子', sku_code: 'S1', price: 2500, description: '描述' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: '新建商品' }))
    dialog = within(await screen.findByRole('dialog'))
    expect((dialog.getByLabelText('商品编号') as HTMLInputElement).value).toBe('')
    expect((dialog.getByLabelText('商品名称') as HTMLInputElement).value).toBe('')
    fireEvent.click(dialog.getByRole('button', { name: 'OK' }))
    await waitFor(() => expect(dialog.getAllByText(/required/).length).toBeGreaterThan(0))
    expect(createProduct).not.toHaveBeenCalled()
    fireEvent.change(dialog.getByLabelText('商品编号'), { target: { value: 'P2' } })
    fireEvent.change(dialog.getByLabelText('商品名称'), { target: { value: '新商品' } })
    fireEvent.change(dialog.getByLabelText('默认 SKU 编号'), { target: { value: 'S2' } })
    fireEvent.click(dialog.getByRole('button', { name: 'OK' }))
    await waitFor(() => expect(createProduct).toHaveBeenCalledWith({ product_code: 'P2', name: '新商品', sku_code: 'S2', price: 0, description: '' }))
  })
  it('上下架保留确认提示及业务 API', async () => {
    vi.mocked(setProductStatus).mockResolvedValue(undefined)
    render(<ProductsPage canEdit />)
    await screen.findByText('保温杯')
    fireEvent.click(screen.getByRole('button', { name: '下 架' }))
    await screen.findByText('确认下架商品？')
    expect(setProductStatus).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'OK' }))
    await waitFor(() => expect(setProductStatus).toHaveBeenCalledWith(1, 'inactive'))
  })
})
