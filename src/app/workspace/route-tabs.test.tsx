import { sessionFixture } from '../../../tests/access-fixtures'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { useEffect, useState } from 'react'
import { ConfigProvider, Input } from 'antd'

import type * as MockedModule from '../router/route-registry'
import { SchemaForm } from '../../shared/ui/schema-form/SchemaForm'
import { BaseModal } from '../../shared/ui/base-modal/BaseModal'
import { requestJson } from '../../shared/api/http-client'
import { mutationCount, setMutationOwner, trackMutation } from '../../shared/api/mutation-tracker'

import { RouteWorkspace } from './RouteWorkspace'
import { affectedPaths, nextPath } from './tab-state'
import { clearTabPaths, readTabPaths, saveTabPaths, tabStorageKey } from './tab-storage'

// 使用真实 Router、Activity、表单与弹框，只隔离各业务模块的接口复杂度。
vi.mock('../router/route-registry', async (importOriginal) => {
  const original = await importOriginal<typeof MockedModule>()
  return {
    ...original,
    RouteView: ({ location }: { location: ReturnType<typeof useLocation> }) => (
      <Routes location={location}>
        <Route
          path="*"
          element={<TestPage />}
        />
      </Routes>
    ),
  }
})
const user = sessionFixture('tabs-demo', true)
const onLogout = vi.fn(async () => {})
const reads = vi.fn()
/** 可观测页面路由上下文、表单草稿、弹层及隐藏时查询清理。 */
function TestPage() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    reads(location.pathname, controller.signal)
    return () => controller.abort()
  }, [location.pathname])
  return (
    <>
      <output data-testid="page-path">{location.pathname}</output>
      <output data-testid="page-query">{location.search}</output>
      <SchemaForm<{ name: string }>
        columns={[{ key: 'name', label: '编辑名称', element: <Input /> }]}
        onFinish={() => {}}
      />
      <button onClick={() => setOpen(true)}>打开弹框</button>
      <button onClick={() => void requestJson('/test-write', { method: 'POST' })}>
        提交写操作
      </button>
      {open && (
        <BaseModal
          open
          title="缓存弹框"
          footer={null}
          onRequestClose={() => setOpen(false)}
        >
          <Input aria-label="弹框草稿" />
        </BaseModal>
      )}
    </>
  )
}
/** 菜单操作与生产布局调用同一控制器，便于断言状态转换。 */
function mount(initial = '/') {
  return render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <MemoryRouter initialEntries={[initial]}>
        <RouteWorkspace
          user={user}
          onPasswordChanged={() => {}}
          onLogout={onLogout}
        >
          {({ workspace, navigateTo, requestLogout }) => (
            <>
              <button onClick={() => navigateTo('/products')}>去商品</button>
              <button onClick={() => navigateTo('/inventory')}>去库存</button>
              <button onClick={() => navigateTo('/')}>去首页</button>
              <button onClick={requestLogout}>退出</button>
              {workspace}
            </>
          )}
        </RouteWorkspace>
      </MemoryRouter>
    </ConfigProvider>,
  )
}
/** 活动容器与缓存 DOM 分开选择，避免隐藏页面的同名字段干扰。 */
function active() {
  return within(document.querySelector<HTMLElement>('[data-route-page]:not([hidden])')!)
}
async function context(title: string) {
  fireEvent.contextMenu(
    screen.getByRole('tab', { name: title }).querySelector('[data-route-tab-label]')!,
  )
  await screen.findByRole('menu')
}
beforeEach(() => {
  reads.mockClear()
  setMutationOwner()
  onLogout.mockClear()
})

describe('标签记录与关闭规则', () => {
  it('过滤越权、未知、重复和损坏记录，并按账号隔离', () => {
    sessionStorage.setItem(
      tabStorageKey(sessionFixture(user.username, false)),
      JSON.stringify({
        version: 2,
        paths: ['/users', '/products/', '/products', '/unknown', 99, '/'],
      }),
    )
    expect(readTabPaths(sessionFixture(user.username, false))).toEqual(['/', '/products'])
    expect(readTabPaths({ ...user, username: 'another' })).toEqual(['/'])
    sessionStorage.setItem(tabStorageKey(user), '{bad')
    expect(readTabPaths(user)).toEqual(['/'])
    sessionStorage.setItem('liteoms.pending', 'keep')
    clearTabPaths(user)
    expect(sessionStorage.getItem('liteoms.pending')).toBe('keep')
  })
  it('关闭当前优先左邻，批量操作保留固定首页', () => {
    const paths = ['/', '/products', '/inventory', '/orders']
    expect(nextPath(paths, '/inventory', '/inventory', 'close')).toBe('/products')
    expect(affectedPaths(paths, '/products', 'others')).toEqual(['/inventory', '/orders'])
    expect(nextPath(paths, '/orders', '/products', 'others')).toBe('/products')
    expect(nextPath(paths, '/orders', '/orders', 'all')).toBe('/')
  })
  it('写操作登记绑定开始页面，完成前切页不会转移或丢失保护', () => {
    setMutationOwner('page-a')
    const finish = trackMutation('POST', '/orders')
    setMutationOwner('page-b')
    expect(mutationCount('page-a')).toBe(1)
    expect(mutationCount('page-b')).toBe(0)
    finish()
    finish()
    expect(mutationCount('page-a')).toBe(0)
  })
})

describe('Activity 页签行为', () => {
  it('退出始终二次确认，取消保留草稿，连续点击不重复弹框或退出', async () => {
    let finish!: () => void
    onLogout.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    mount('/products')
    fireEvent.click(screen.getByText('退出'))
    fireEvent.click(screen.getByText('退出'))
    await screen.findByRole('dialog')
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(onLogout).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /取\s*消/ }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.change(active().getByLabelText('编辑名称'), { target: { value: '保留的草稿' } })
    fireEvent.click(screen.getByText('退出'))
    await screen.findByText('退出后需要重新登录，未保存的编辑将被丢弃。')
    expect(screen.queryByText('放弃未保存的编辑？')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /取\s*消/ }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect((active().getByLabelText('编辑名称') as HTMLInputElement).value).toBe('保留的草稿')
    fireEvent.click(screen.getByText('退出'))
    fireEvent.click(await screen.findByRole('button', { name: '确认退出' }))
    await waitFor(() => expect(onLogout).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByText('退出'))
    expect(onLogout).toHaveBeenCalledTimes(1)
    await act(async () => {
      finish()
    })
  })
  it('提交期间禁止退出，确认期间新增提交也会再次拦截', async () => {
    mount('/products')
    const finish = trackMutation('POST', '/orders')
    try {
      fireEvent.click(screen.getByText('退出'))
      await screen.findByText('有操作正在提交，请等待完成后重试。')
      expect(screen.queryByText('确认退出登录？')).toBeNull()
    } finally {
      finish()
    }
    fireEvent.click(screen.getByText('退出'))
    await screen.findByRole('dialog')
    const finishNew = trackMutation('POST', '/orders')
    try {
      fireEvent.click(screen.getByRole('button', { name: '确认退出' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(onLogout).not.toHaveBeenCalled()
    } finally {
      finishNew()
    }
  })
  it('跨页签导航恢复合法查询上下文，并保存供刷新恢复', async () => {
    mount('/dictionaries?type_id=12')
    expect(active().getByTestId('page-query').textContent).toBe('?type_id=12')
    fireEvent.click(screen.getByText('去库存'))
    await waitFor(() => expect(active().getByTestId('page-path').textContent).toBe('/inventory'))
    fireEvent.click(screen.getByRole('tab', { name: '字典管理' }))
    await waitFor(() => expect(active().getByTestId('page-query').textContent).toBe('?type_id=12'))
    expect(JSON.parse(sessionStorage.getItem(tabStorageKey(user))!).searches['/dictionaries']).toBe(
      '?type_id=12',
    )
  })
  it('恢复只挂载当前地址，切换保留草稿、路由上下文及独立滚动', async () => {
    saveTabPaths(user, ['/', '/products', '/inventory'])
    mount('/products')
    expect(screen.getAllByTestId('page-path')).toHaveLength(1)
    fireEvent.change(active().getByLabelText('编辑名称'), { target: { value: '未保存商品' } })
    const productRoot = document.querySelector<HTMLElement>('[data-route-page]:not([hidden])')!
    productRoot.scrollTop = 180
    fireEvent.scroll(productRoot)
    const firstSignal = reads.mock.calls.find((call) => call[0] === '/products')![1] as AbortSignal
    fireEvent.click(screen.getByText('去库存'))
    await waitFor(() => expect(active().getByTestId('page-path').textContent).toBe('/inventory'))
    expect(firstSignal.aborted).toBe(true)
    expect(within(productRoot).getByTestId('page-path').textContent).toBe('/products')
    fireEvent.click(screen.getByText('去商品'))
    await waitFor(() =>
      expect((active().getByLabelText('编辑名称') as HTMLInputElement).value).toBe('未保存商品'),
    )
    expect(productRoot.scrollTop).toBe(180)
    expect(reads.mock.calls.filter((call) => call[0] === '/products')).toHaveLength(2)
    expect(JSON.parse(sessionStorage.getItem(tabStorageKey(user))!).paths).toEqual([
      '/',
      '/products',
      '/inventory',
    ])
  })
  it('仅当前标签显示刷新；刷新只重建该实例并支持取消丢弃草稿', async () => {
    mount('/products')
    fireEvent.change(active().getByLabelText('编辑名称'), { target: { value: '草稿' } })
    fireEvent.click(screen.getByText('去库存'))
    await context('商品管理')
    expect(within(screen.getByRole('menu')).queryByText('刷新')).toBeNull()
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
    fireEvent.click(screen.getByText('去商品'))
    await context('商品管理')
    fireEvent.click(within(screen.getByRole('menu')).getByText('刷新'))
    fireEvent.click(await screen.findByText('保留编辑'))
    expect((active().getByLabelText('编辑名称') as HTMLInputElement).value).toBe('草稿')
    await context('商品管理')
    fireEvent.click(within(screen.getByRole('menu')).getByText('刷新'))
    fireEvent.click(await screen.findByRole('button', { name: '放弃并继续' }))
    await waitFor(() =>
      expect((active().getByLabelText('编辑名称') as HTMLInputElement).value).toBe(''),
    )
    expect(screen.getAllByTestId('page-path')).toHaveLength(2)
  })
  it('隐藏页提交期间阻止关闭所有，结束后原子关闭并回首页', async () => {
    let resolve!: (response: Response) => void
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((done) => {
            resolve = done
          }),
      ),
    )
    mount('/products')
    fireEvent.click(active().getByText('提交写操作'))
    fireEvent.click(screen.getByText('去库存'))
    await context('库存管理')
    fireEvent.click(within(screen.getByRole('menu')).getByText('关闭所有'))
    await screen.findByText('有操作正在提交，请等待完成后重试。')
    expect(screen.getAllByRole('tab')).toHaveLength(3)
    await act(async () => {
      resolve(new Response(null, { status: 204 }))
    })
    await context('库存管理')
    fireEvent.click(within(screen.getByRole('menu')).getByText('关闭所有'))
    await waitFor(() => expect(screen.getAllByRole('tab')).toHaveLength(1))
    await waitFor(() => expect(active().getByTestId('page-path').textContent).toBe('/'))
    vi.unstubAllGlobals()
  })
  it('普通弹框隐藏时退出展示，重新激活恢复原草稿', async () => {
    mount('/products')
    fireEvent.click(active().getByText('打开弹框'))
    fireEvent.change(await screen.findByLabelText('弹框草稿'), { target: { value: '弹框输入' } })
    fireEvent.click(screen.getByText('去库存'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(screen.getByText('去商品'))
    await waitFor(() => expect(active().getByTestId('page-path').textContent).toBe('/products'))
    await screen.findByRole('dialog')
    expect((screen.getByLabelText('弹框草稿') as HTMLInputElement).value).toBe('弹框输入')
  })
})
