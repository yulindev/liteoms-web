import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { renderWithAccess as render } from '../../../../tests/access-fixtures'
import { HomePage } from './HomePage'
import { getOverview } from '../api/dashboard-api'

vi.mock('../api/dashboard-api', () => ({ getOverview: vi.fn() }))
vi.mock('../../warehouses/components/WarehouseSelect', () => ({
  WarehouseSelect: () => <div>仓库选择器</div>,
}))
beforeEach(() => {
  vi.mocked(getOverview).mockReset()
})
it('按统计区块展示指标并传递精确筛选，不在工作台提供写操作', async () => {
  vi.mocked(getOverview).mockResolvedValue({
    generated_at: '2026-12-15T02:00:00Z',
    timezone: 'Asia/Shanghai',
    today_from: '2026-12-14T16:00:00Z',
    today_to: '2026-12-15T16:00:00Z',
    orders: { scope: 'all', today: 3, first: 2, continue: 1, items: [] },
  })
  const navigate = vi.fn()
  render(
    <HomePage
      quickLinks={[]}
      onNavigate={navigate}
    />,
  )
  await screen.findByText('待首次发货')
  fireEvent.click(screen.getAllByRole('button', { name: '查看' })[1]!)
  expect(navigate).toHaveBeenCalledWith('/orders?work_view=first')
  expect(screen.queryByText('导入异常待处理')).toBeNull()
  expect(screen.queryByRole('button', { name: '发货' })).toBeNull()
})
it('加载失败显示错误，不将失败伪装成业务零值', async () => {
  vi.mocked(getOverview).mockRejectedValue(new Error('failed'))
  render(
    <HomePage
      quickLinks={[]}
      onNavigate={vi.fn()}
    />,
  )
  await screen.findByText('工作台加载失败，请重试')
  expect(screen.queryByText('今日新增订单')).toBeNull()
})
