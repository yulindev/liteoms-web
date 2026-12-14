import { renderWithAccess as render } from '../../../tests/access-fixtures'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'

import { HttpError } from '../../shared/api/http-client'

import { ProductsPage } from './pages/ProductsPage'
import { createProduct, listProducts, setProductStatus, updateProduct } from './api/product-api'
import type { Product } from './api/product-api'

vi.mock('./api/product-api', () => ({
  createProduct: vi.fn(),
  listProducts: vi.fn(),
  setProductStatus: vi.fn(),
  updateProduct: vi.fn(),
}))
/** 固定商品用来验证配置表单回填、禁用编号和列表过滤。 */
const product: Product = {
  id: 1,
  product_code: 'P1',
  name: '保温杯',
  description: '描述',
  status: 'active',
  sku_code: 'S1',
  price: 2500,
}
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listProducts).mockResolvedValue({ items: [product], total: 21 })
})

describe('商品公共组件接入', () => {
  it('严格模式下编辑回填全部字段，关闭后切换商品及新建不串值', async () => {
    // 开发入口启用 StrictMode，测试同样覆盖表单重复挂载与清理。
    const second: Product = {
      ...product,
      id: 2,
      product_code: 'P2',
      name: '水壶',
      sku_code: 'S2',
      price: 0,
      description: '',
    }
    vi.mocked(listProducts).mockResolvedValue({ items: [product, second], total: 2 })
    render(
      <StrictMode>
        <ProductsPage canEdit />
      </StrictMode>,
    )
    await screen.findByText('保温杯')
    await userEvent.click(screen.getAllByRole('button', { name: /编\s*辑/ })[0])
    // 首次打开和再次打开都必须保留名称、不可编辑编号、价格及描述。
    let dialog = within(await screen.findByRole('dialog'))
    await waitFor(() =>
      expect((dialog.getByLabelText('商品编号') as HTMLInputElement).value).toBe('P1'),
    )
    expect((dialog.getByLabelText('商品名称') as HTMLInputElement).value).toBe('保温杯')
    expect((dialog.getByLabelText('默认 SKU 编号') as HTMLInputElement).value).toBe('S1')
    expect((dialog.getByLabelText('销售价格（分）') as HTMLInputElement).value).toBe('2500')
    expect((dialog.getByLabelText('商品描述') as HTMLTextAreaElement).value).toBe('描述')
    await userEvent.click(dialog.getByRole('button', { name: '取消' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await userEvent.click(screen.getAllByRole('button', { name: /编\s*辑/ })[1])
    dialog = within(await screen.findByRole('dialog'))
    await waitFor(() =>
      expect((dialog.getByLabelText('商品编号') as HTMLInputElement).value).toBe('P2'),
    )
    expect((dialog.getByLabelText('商品名称') as HTMLInputElement).value).toBe('水壶')
    expect((dialog.getByLabelText('销售价格（分）') as HTMLInputElement).value).toBe('0')
    await userEvent.click(dialog.getByRole('button', { name: '取消' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await userEvent.click(screen.getByRole('button', { name: '新建商品' }))
    dialog = within(await screen.findByRole('dialog'))
    expect((dialog.getByLabelText('商品编号') as HTMLInputElement).value).toBe('')
    expect((dialog.getByLabelText('商品名称') as HTMLInputElement).value).toBe('')
    expect((dialog.getByLabelText('销售价格（分）') as HTMLInputElement).value).toBe('0')
  })
  it('搜索、分页和重置保留接口参数约定', async () => {
    render(<ProductsPage canEdit={false} />)
    await screen.findByText('保温杯')
    fireEvent.change(screen.getByLabelText('商品名称'), { target: { value: '杯' } })
    fireEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
    await waitFor(() =>
      expect(listProducts).toHaveBeenLastCalledWith(1, 20, '杯', '', expect.any(AbortSignal)),
    )
    await userEvent.click(within(screen.getByTitle('2')).getByRole('button'))
    await waitFor(() =>
      expect(listProducts).toHaveBeenLastCalledWith(2, 20, '杯', '', expect.any(AbortSignal)),
    )
    fireEvent.click(screen.getByRole('button', { name: /重\s*置/ }))
    await waitFor(() =>
      expect(listProducts).toHaveBeenLastCalledWith(1, 20, '', '', expect.any(AbortSignal)),
    )
    expect(screen.queryByRole('button', { name: '新建商品' })).toBeNull()
  })
  it('编辑失败保留输入，重新打开新建清空旧值并验证必填', async () => {
    vi.mocked(updateProduct)
      .mockRejectedValueOnce(new HttpError('network'))
      .mockResolvedValueOnce(undefined)
    vi.mocked(createProduct).mockResolvedValue(undefined)
    render(<ProductsPage canEdit />)
    await screen.findByText('保温杯')
    fireEvent.click(screen.getByRole('button', { name: /编\s*辑/ }))
    let dialog = within(await screen.findByRole('dialog'))
    expect((dialog.getByLabelText('商品编号') as HTMLInputElement).disabled).toBe(true)
    expect((dialog.getByLabelText('默认 SKU 编号') as HTMLInputElement).disabled).toBe(true)
    fireEvent.change(dialog.getByLabelText('商品名称'), { target: { value: '新杯子' } })
    fireEvent.click(await dialog.findByRole('button', { name: '保存' }))
    await dialog.findByText('网络连接失败，请检查连接。')
    await waitFor(() =>
      expect((dialog.getByRole('button', { name: '保存' }) as HTMLButtonElement).disabled).toBe(
        false,
      ),
    )
    expect((dialog.getByLabelText('商品名称') as HTMLInputElement).value).toBe('新杯子')
    fireEvent.click(await dialog.findByRole('button', { name: '保存' }))
    await waitFor(() =>
      expect(updateProduct).toHaveBeenLastCalledWith(1, {
        product_code: 'P1',
        name: '新杯子',
        sku_code: 'S1',
        price: 2500,
        description: '描述',
      }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: '新建商品' }))
    dialog = within(await screen.findByRole('dialog'))
    expect((dialog.getByLabelText('商品编号') as HTMLInputElement).value).toBe('')
    expect((dialog.getByLabelText('商品名称') as HTMLInputElement).value).toBe('')
    fireEvent.click(await dialog.findByRole('button', { name: '保存' }))
    await waitFor(() => expect(dialog.getAllByText(/required/).length).toBeGreaterThan(0))
    expect(createProduct).not.toHaveBeenCalled()
    fireEvent.change(dialog.getByLabelText('商品编号'), { target: { value: 'P2' } })
    fireEvent.change(dialog.getByLabelText('商品名称'), { target: { value: '新商品' } })
    fireEvent.change(dialog.getByLabelText('默认 SKU 编号'), { target: { value: 'S2' } })
    fireEvent.click(await dialog.findByRole('button', { name: '保存' }))
    await waitFor(() =>
      expect(createProduct).toHaveBeenCalledWith({
        product_code: 'P2',
        name: '新商品',
        sku_code: 'S2',
        price: 0,
        description: '',
      }),
    )
  })
  it('上下架保留确认提示及业务 API', async () => {
    vi.mocked(setProductStatus).mockResolvedValue(undefined)
    render(<ProductsPage canEdit />)
    await screen.findByText('保温杯')
    fireEvent.click(screen.getByRole('button', { name: /下\s*架/ }))
    await screen.findByText('确认下架商品？')
    expect(setProductStatus).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'OK' }))
    await waitFor(() => expect(setProductStatus).toHaveBeenCalledWith(1, 'inactive'))
  })
})
