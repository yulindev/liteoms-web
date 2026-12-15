import { sessionFixture } from '../../tests/access-fixtures'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { StrictMode } from 'react'
import { ConfigProvider, Input } from 'antd'

import { AccessEditorModal } from '../features/access/components/AccessEditorModal'

import { App } from './App'
import { tabStorageKey } from './workspace/tab-storage'
import { CachedPage } from './workspace/CachedPage'

/** 只替换网络响应，完整验证真实应用路由、布局与业务页面。 */
function mockServer(role: 'admin' | 'operator' = 'admin') {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/auth/access') {
        return Response.json(sessionFixture('fixture', role === 'admin').access)
      }
      if (url === '/api/auth/me') {
        return Response.json(sessionFixture('app-demo', role === 'admin'))
      }
      if (url === '/api/auth/logout') {
        return new Response(null, { status: 204 })
      }
      if (url === '/api/auth/change-password') {
        return Response.json({ message: '密码修改成功' })
      }
      if (url.startsWith('/api/products?')) {
        return Response.json({
          items: [
            {
              id: 1,
              product_code: 'P1',
              sku_code: 'S1',
              name: '演示商品',
              price: 100,
              description: '原描述',
              status: 'active',
            },
          ],
          total: 1,
        })
      }
      throw new Error('unexpected URL: ' + url)
    }),
  )
}
afterEach(() => vi.unstubAllGlobals())
describe('真实应用页签接入', () => {
  it('账号菜单打开独立密码弹框，不新增页签，修改成功后退出并清理缓存', async () => {
    mockServer()
    render(
      <MemoryRouter initialEntries={['/products']}>
        <App />
      </MemoryRouter>,
    )
    await screen.findByText('演示商品', {}, { timeout: 10000 })
    fireEvent.click(screen.getByRole('button', { name: '账号菜单' }))
    fireEvent.click(await screen.findByText('修改密码'))
    const dialog = within(await screen.findByRole('dialog'))
    expect(screen.getAllByRole('tab')).toHaveLength(2)
    expect(screen.queryByRole('tab', { name: '修改密码' })).toBeNull()
    for (const [name, value] of [
      ['当前密码', 'old-password'],
      ['新密码', 'new-password'],
      ['确认新密码', 'new-password'],
    ]) {
      fireEvent.change(dialog.getByLabelText(name), { target: { value } })
    }
    fireEvent.click(dialog.getByRole('button', { name: '确认修改' }))
    await screen.findByRole('button', { name: /登\s*录/ })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sessionStorage.getItem(tabStorageKey(sessionFixture('app-demo')))).toBeNull()
  })
  it('严格模式下编辑切页恢复、去除主标题，退出清理页签但保留未知请求', async () => {
    mockServer()
    sessionStorage.setItem('liteoms.pending-demo', 'original-request')
    render(
      <StrictMode>
        <ConfigProvider theme={{ token: { motion: false } }}>
          <MemoryRouter initialEntries={['/products']}>
            <App />
          </MemoryRouter>
        </ConfigProvider>
      </StrictMode>,
    )
    await screen.findByText('演示商品', {}, { timeout: 10000 })
    expect(screen.queryByRole('heading', { name: '商品管理' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /编\s*辑/ }))
    const dialog = within(await screen.findByRole('dialog'))
    fireEvent.change(dialog.getByLabelText('商品名称'), { target: { value: '保留的商品编辑' } })
    fireEvent.click(screen.getByRole('menuitem', { name: '工作台' }))
    await screen.findByText('快捷入口')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(screen.getByRole('menuitem', { name: '基础资料' }))
    const restored = within(await screen.findByRole('dialog'))
    expect((restored.getByLabelText('商品名称') as HTMLInputElement).value).toBe('保留的商品编辑')
    fireEvent.click(restored.getByRole('button', { name: '取消' }))
    fireEvent.click(await screen.findByRole('button', { name: '放弃并继续' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: '账号菜单' }))
    fireEvent.click(await screen.findByText('退出登录'))
    fireEvent.click(await screen.findByRole('button', { name: '确认退出' }))
    await screen.findByRole('button', { name: /登\s*录/ })
    expect(sessionStorage.getItem(tabStorageKey(sessionFixture('app-demo', true)))).toBeNull()
    expect(sessionStorage.getItem('liteoms.pending-demo')).toBe('original-request')
  })
  it('越权地址不加入标签，也不恢复管理员历史菜单', async () => {
    mockServer('operator')
    sessionStorage.setItem(
      tabStorageKey(sessionFixture('app-demo', false)),
      JSON.stringify({ version: 2, paths: ['/', '/users', '/products'] }),
    )
    render(
      <ConfigProvider theme={{ token: { motion: false } }}>
        <MemoryRouter initialEntries={['/users']}>
          <App />
        </MemoryRouter>
      </ConfigProvider>,
    )
    await screen.findByText('没有用户管理权限')
    expect(screen.queryByRole('tab', { name: '用户管理' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: '用户管理' })).toBeNull()
    expect(screen.getByRole('tab', { name: '商品管理' })).toBeTruthy()
  })
  it('新建业务员的密码在 Activity 隐藏后清理', async () => {
    const page = (active: boolean) => (
      <ConfigProvider theme={{ token: { motion: false } }}>
        <CachedPage
          active={active}
          owner="sensitive"
        >
          <AccessEditorModal<{ password: string }>
            title="新增用户"
            initialValues={{ password: '' }}
            sensitiveFields={['password']}
            columns={[{ key: 'password', label: '密码', element: <Input.Password /> }]}
            busy={false}
            onClose={() => {}}
            onSubmit={async () => {}}
          />
        </CachedPage>
      </ConfigProvider>
    )
    const view = render(page(true))
    fireEvent.change(await screen.findByLabelText('密码'), {
      target: { value: 'temporary-secret' },
    })
    view.rerender(page(false))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    view.rerender(page(true))
    await screen.findByRole('dialog')
    await waitFor(() => expect((screen.getByLabelText('密码') as HTMLInputElement).value).toBe(''))
  })
})
