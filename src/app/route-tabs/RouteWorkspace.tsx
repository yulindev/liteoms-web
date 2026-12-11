import { Dropdown, message, Modal, Tabs } from 'antd'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { Location } from 'react-router'
import type { SessionUser } from '../../features/auth/api/auth-api'
import { mutationCount, setMutationOwner } from '../../shared/api/mutation-tracker'
import { allowedRoute, normalizePath, ROUTES, RouteView } from '../route-catalog'
import { CachedPage } from './CachedPage'
import { affectedPaths, nextPath } from './tab-state'
import type { RouteTab, TabAction } from './tab-state'
import { readTabPaths, saveTabPaths } from './tab-storage'

/** 恢复标签只创建位置记录，访问后再挂载对应页面。 */
function createTab(path: string, location?: Location): RouteTab {
  return { path, version: 0, visited: !!location, location: location ?? { pathname: path, search: '', hash: '', state: null, key: path } }
}
/** 页签及退出保护在 Activity 外层管理，隐藏页面不丢失提交登记。 */
export function RouteWorkspace({ user, onPasswordChanged, onLogout, children }: {
  user: SessionUser; onPasswordChanged: () => void; onLogout: () => Promise<void>
  children: (controls: { requestLogout: () => void; navigateTo: (path: string) => void; workspace: ReactNode }) => ReactNode
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const current = normalizePath(location.pathname)
  const currentRef = useRef(current)
  currentRef.current = current
  const [tabs, setTabs] = useState<RouteTab[]>(() => {
    const paths = readTabPaths(user)
    if (allowedRoute(current, user) && !paths.includes(current)) paths.push(current)
    return paths.map((path) => createTab(path, path === current ? location : undefined))
  })
  // 异步确认后始终读取最新实例，不使用打开菜单时的过期状态。
  const tabsRef = useRef(tabs)
  tabsRef.current = tabs
  const commandPending = useRef(false)
  const [modal, modalContext] = Modal.useModal()
  const [feedback, messageContext] = message.useMessage()
  /** 账号、角色、路径及刷新版本共同标识请求所属实例。 */
  function owner(path: string, version: number) { return JSON.stringify([user.username, user.role, path, version]) }
  useLayoutEffect(() => {
    if (!allowedRoute(current, user)) return
    setTabs((previous) => {
      const existing = previous.find((tab) => tab.path === current)
      if (!existing) return [...previous, createTab(current, location)]
      if (existing.visited && existing.location === location) return previous
      return previous.map((tab) => tab.path === current ? { ...tab, visited: true, location } : tab)
    })
  }, [current, location, user])
  const version = tabs.find((tab) => tab.path === current)?.version ?? 0
  useLayoutEffect(() => { setMutationOwner(owner(current, version)); return () => setMutationOwner() }, [current, version, user.username, user.role])
  const pathsKey = JSON.stringify(tabs.map((tab) => tab.path))
  useEffect(() => { saveTabPaths(user.username, JSON.parse(pathsKey) as string[]) }, [pathsKey, user.username])

  /** 任一受影响页面正在提交，就禁止整批销毁。 */
  function busy(paths: string[]) {
    return paths.some((path) => mutationCount(owner(path, tabsRef.current.find((tab) => tab.path === path)?.version ?? 0)) > 0)
  }
  /** 草稿标记保留在缓存 DOM 中，不依赖隐藏时会被清理的 Effect。 */
  function dirty(paths: string[]) {
    const owners = paths.map((path) => owner(path, tabsRef.current.find((tab) => tab.path === path)?.version ?? 0))
    return [...document.querySelectorAll<HTMLElement>('[data-page-owner]')].some((node) => owners.includes(node.dataset.pageOwner ?? '') && !!node.querySelector('[data-page-dirty="true"]'))
  }
  /** 确认之后再次检查提交状态，避免等待期间新发起的写请求被销毁。 */
  async function permit(paths: string[]) {
    if (busy(paths)) { void feedback.warning('有操作正在提交，请等待完成后重试。'); return false }
    if (dirty(paths) && !await modal.confirm({ title: '放弃未保存的编辑？', content: '此操作会清除受影响页面的编辑草稿。', okText: '放弃并继续', cancelText: '保留编辑' })) return false
    if (busy(paths)) { void feedback.warning('有操作正在提交，请等待完成后重试。'); return false }
    return true
  }
  useEffect(() => {
    /** 浏览器刷新/关闭无法使用异步确认，交给原生离开提示保护未完成操作。 */
    function beforeUnload(event: BeforeUnloadEvent) {
      const paths = [...tabsRef.current.map((tab) => tab.path), '/change-password']
      if (busy(paths) || dirty(paths)) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  })
  /** 一次只执行一个关闭或刷新命令，校验通过后整体应用。 */
  async function perform(target: string, action: TabAction) {
    if (commandPending.current || !tabsRef.current.some((tab) => tab.path === target)) return
    if (action === 'refresh' && currentRef.current !== target) return
    commandPending.current = true
    try {
      const paths = tabsRef.current.map((tab) => tab.path)
      const startedCurrent = currentRef.current
      const affected = affectedPaths(paths, target, action)
      if (action === 'all' && startedCurrent === '/change-password') affected.push('/change-password')
      if (!await permit(affected)) return
      // 确认期间若通过浏览器返回改变上下文，本次命令作废，避免误删新页面。
      if (startedCurrent !== currentRef.current || JSON.stringify(paths) !== JSON.stringify(tabsRef.current.map((tab) => tab.path))) return
      if (action === 'refresh') {
        if (currentRef.current !== target) return
        setTabs((previous) => previous.map((tab) => tab.path === target ? { ...tab, version: tab.version + 1 } : tab))
      } else {
        const destination = nextPath(paths, currentRef.current, target, action)
        setTabs((previous) => previous.filter((tab) => !affected.includes(tab.path)))
        if (destination !== currentRef.current) navigate(destination)
      }
    } finally { commandPending.current = false }
  }
  /** 密码页不缓存；离开时也执行草稿及提交保护。 */
  async function navigateTo(path: string) {
    // 原生 Select、RangePicker 接收 Escape 后关闭临时浮层，值仍由表单保存。
    const focused = document.activeElement
    if (focused instanceof HTMLElement) {
      if (focused.closest('.ant-select-open') || focused.getAttribute('aria-expanded') === 'true') focused.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }))
      focused.blur()
    }
    if (currentRef.current === '/change-password' && path !== currentRef.current) {
      if (commandPending.current) return
      commandPending.current = true
      try { if (await permit(['/change-password'])) navigate(path) } finally { commandPending.current = false }
    } else navigate(path)
  }
  /** 退出检查所有已挂载页，包括隐藏页面和密码页。 */
  async function requestLogout() {
    if (commandPending.current) return
    commandPending.current = true
    try { if (await permit([...tabsRef.current.map((tab) => tab.path), '/change-password'])) await onLogout() } finally { commandPending.current = false }
  }
  const workspace = <>
    <div className="shrink-0 border-0 border-b border-solid border-[#f0f0f0] bg-white max-[576px]:px-3"><Tabs classNames={{ header: 'mb-0', body: 'hidden' }} type="editable-card" hideAdd activeKey={allowedRoute(current, user) ? current : undefined}
      onChange={(path) => void navigateTo(path)} onEdit={(path, action) => { if (action === 'remove' && typeof path === 'string') void perform(path, 'close') }}
      items={tabs.map((tab) => ({ key: tab.path, closable: tab.path !== '/', label: <Dropdown trigger={['contextMenu']} menu={{
        items: [...(tab.path === current ? [{ key: 'refresh', label: '刷新' }] : []), { key: 'others', label: '关闭其他' }, { key: 'all', label: '关闭所有' }],
        onClick: ({ key }) => { if (key === 'refresh' || key === 'others' || key === 'all') void perform(tab.path, key) },
      }}><span data-route-tab-label="true" className="inline-block px-1 py-0.5">{ROUTES.find((route) => route.path === tab.path)?.title}</span></Dropdown> }))} /></div>
    <div className="relative min-h-0 flex-1 overflow-hidden">{tabs.filter((tab) => tab.visited).map((tab) => <CachedPage key={tab.path + ':' + tab.version} owner={owner(tab.path, tab.version)} active={tab.path === current}>
      <RouteView location={tab.location} user={user} onPasswordChanged={onPasswordChanged} />
    </CachedPage>)}
    {!allowedRoute(current, user) && <CachedPage key={current} owner={owner(current, 0)} active><RouteView location={location} user={user} onPasswordChanged={onPasswordChanged} /></CachedPage>}
    </div>{modalContext}{messageContext}
  </>
  return children({ requestLogout: () => void requestLogout(), navigateTo: (path) => void navigateTo(path), workspace })
}
