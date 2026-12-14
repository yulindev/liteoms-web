import { sessionFixture } from '../../../tests/access-fixtures'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { Grid } from 'antd'

import { App } from '../App'
import { AppProviders } from '../providers/AppProviders'
import {
  visibleModules,
  moduleDestination,
  navigationStorageKey,
  rememberRoute,
  sidebarStorageKey,
  clearNavigation,
} from '../navigation/navigation-selectors'
import { readTabRecords, saveTabPaths, tabStorageKey } from '../workspace/tab-storage'
import { i18next, LANGUAGE_KEY, messagesFor } from '../../shared/i18n'
import { THEME_KEY } from '../theme/ThemeProvider'
import { formatDateTime } from '../../shared/i18n/format'

/** 使用真实应用和Provider，接口仅提供确定的本地夹具，不启动服务。 */
function mount(path = '/products', role: 'admin' | 'operator' = 'admin') {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/auth/access') {
        return Response.json(sessionFixture('fixture', role === 'admin').access)
      }
      if (url === '/api/auth/me') {
        return Response.json(sessionFixture('layout-test', role === 'admin'))
      }
      if (url.startsWith('/api/products?')) {
        return Response.json({
          items: [
            {
              id: 1,
              product_code: 'P1',
              sku_code: 'S1',
              name: '保留商品原文',
              price: 100,
              description: '业务原文',
              status: 'active',
            },
          ],
          total: 1,
        })
      }
      if (url === '/api/auth/logout') {
        return new Response(null, { status: 204 })
      }
      throw new Error('unmocked request')
    }),
  )
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </AppProviders>,
  )
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('主题和语言切换保留实际编辑草稿、业务原文和页签实例', async () => {
  mount()
  await screen.findByText('保留商品原文', {}, { timeout: 10000 })
  fireEvent.click(screen.getByRole('button', { name: /^编辑$/ }))
  const dialog = within(await screen.findByRole('dialog'))
  fireEvent.change(dialog.getByLabelText('商品名称'), { target: { value: '不可丢失的草稿' } })
  fireEvent.click(screen.getByRole('button', { name: '切换主题' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: /深色/ }))
  await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'))
  expect(
    (within(screen.getByRole('dialog')).getByLabelText('商品名称') as HTMLInputElement).value,
  ).toBe('不可丢失的草稿')
  fireEvent.click(screen.getByRole('button', { name: '切换语言' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: 'English' }))
  await waitFor(() => expect(i18next.language).toBe('en-US'))
  const translated = within(await screen.findByRole('dialog'))
  expect(translated.getByText('Edit product')).toBeTruthy()
  expect((translated.getByLabelText('Product name') as HTMLInputElement).value).toBe(
    '不可丢失的草稿',
  )
  expect(screen.getByRole('tab', { name: 'Products' })).toBeTruthy()
  expect(localStorage.getItem(THEME_KEY)).toBe('dark')
  expect(localStorage.getItem(LANGUAGE_KEY)).toBe('en-US')
  expect(screen.getByRole('button', { name: 'Account menu' })).toBeTruthy()
  expect(screen.queryByRole('searchbox')).toBeNull()
  expect(document.documentElement.lang).toBe('en')
})

it('模块按权限过滤，最近菜单与侧栏偏好按账号角色隔离', () => {
  const admin = sessionFixture('a', true),
    operator = sessionFixture('a', false)
  expect(visibleModules(operator).map((module) => module.code)).toEqual([
    'home',
    'catalog',
    'inventory',
    'orders',
  ])
  rememberRoute('/dictionaries', admin)
  expect(
    moduleDestination(
      String(admin.access.navigation.find((node) => node.code === 'system')?.id),
      admin,
    ),
  ).toBe('/dictionaries')
  expect(
    moduleDestination(
      String(operator.access.navigation.find((node) => node.code === 'system')?.id),
      operator,
    ),
  ).toBe('/')
  sessionStorage.setItem(
    navigationStorageKey(operator),
    JSON.stringify({
      [String(operator.access.navigation.find((node) => node.code === 'catalog')?.id)]: '/users',
    }),
  )
  expect(
    moduleDestination(
      String(operator.access.navigation.find((node) => node.code === 'catalog')?.id),
      operator,
    ),
  ).toBe('/products')
  sessionStorage.setItem(sidebarStorageKey(admin), 'true')
  expect(sessionStorage.getItem(sidebarStorageKey(operator))).toBeNull()
  sessionStorage.setItem('pending-business', 'keep')
  clearNavigation(admin)
  expect(sessionStorage.getItem('pending-business')).toBe('keep')
})

it('桌面折叠写会话存储，退出清导航但保留长期偏好与待确认业务请求', async () => {
  const user = sessionFixture('layout-test', true)
  mount()
  await screen.findByText('保留商品原文', {}, { timeout: 10000 })
  fireEvent.click(screen.getByRole('button', { name: '收起菜单' }))
  expect(sessionStorage.getItem(sidebarStorageKey(user))).toBe('true')
  localStorage.setItem(THEME_KEY, 'dark')
  localStorage.setItem(LANGUAGE_KEY, 'en-US')
  sessionStorage.setItem('pending-business', 'keep')
  fireEvent.click(screen.getByRole('button', { name: '账号菜单' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: /退出登录/ }))
  fireEvent.click(await screen.findByRole('button', { name: '确认退出' }))
  await screen.findByRole('button', { name: /登\s*录/ })
  expect(sessionStorage.getItem(sidebarStorageKey(user))).toBeNull()
  expect(sessionStorage.getItem(tabStorageKey(user))).toBeNull()
  expect(sessionStorage.getItem('pending-business')).toBe('keep')
  expect(localStorage.getItem(THEME_KEY)).toBe('dark')
  expect(localStorage.getItem(LANGUAGE_KEY)).toBe('en-US')
})

it('页签恢复过滤越权和任意参数，保留合法字典类型，角色记录互不读取', () => {
  const admin = sessionFixture('a', true)
  saveTabPaths(admin, ['/', '/dictionaries'])
  const value = JSON.parse(sessionStorage.getItem(tabStorageKey(admin))!)
  value.searches = { '/dictionaries': '?type_id=12&token=unsafe' }
  sessionStorage.setItem(tabStorageKey(admin), JSON.stringify(value))
  expect(readTabRecords(admin)).toContainEqual({ path: '/dictionaries', search: '?type_id=12' })
  expect(readTabRecords(sessionFixture(admin.username, false))).toEqual([{ path: '/', search: '' }])
  value.searches['/dictionaries'] = '?type_id=9007199254740992'
  sessionStorage.setItem(tabStorageKey(admin), JSON.stringify(value))
  expect(readTabRecords(admin)[1].search).toBe('')
})

it('跨标签页主题和语言同步，并使用固定业务时区展示时间', async () => {
  mount('/')
  await screen.findByText('当前账号')
  act(() => {
    localStorage.setItem(THEME_KEY, 'dark')
    window.dispatchEvent(new StorageEvent('storage', { key: THEME_KEY }))
  })
  await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'))
  await act(async () => {
    localStorage.setItem(LANGUAGE_KEY, 'en-US')
    window.dispatchEvent(new StorageEvent('storage', { key: LANGUAGE_KEY }))
    await Promise.resolve()
  })
  expect(await screen.findByText('Current account')).toBeTruthy()
  expect(formatDateTime('2026-12-11T00:00:00Z')).toContain('08:00:00')
  expect(formatDateTime('invalid')).toBe('—')
})

it('窄屏收纳模块与工具，菜单抽屉不覆盖桌面折叠偏好', async () => {
  vi.spyOn(Grid, 'useBreakpoint').mockReturnValue({ lg: false, xl: false })
  const user = sessionFixture('layout-test', true)
  sessionStorage.setItem(sidebarStorageKey(user), 'true')
  mount()
  await screen.findByText('保留商品原文')
  expect(screen.getByRole('combobox', { name: '业务模块' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: '切换语言' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '选择菜单' }))
  const drawer = within(await screen.findByRole('dialog'))
  expect(drawer.getByRole('menuitem', { name: /商品管理/ })).toBeTruthy()
  expect(sessionStorage.getItem(sidebarStorageKey(user))).toBe('true')
})

it('翻译资源键完整，语言变化不修改业务数据和权限标识', async () => {
  expect(Object.keys(messagesFor('en-US')).sort()).toEqual(Object.keys(messagesFor('zh-CN')).sort())
  await i18next.changeLanguage('en-US')
  expect(i18next.t('route.inventory')).toBe('Inventory')
  await i18next.changeLanguage('zh-CN')
  expect(i18next.t('route.inventory')).toBe('库存管理')
})
