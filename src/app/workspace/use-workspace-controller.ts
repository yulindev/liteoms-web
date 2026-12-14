import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { Location } from 'react-router'

import type { SessionUser } from '../../features/auth/api/auth-api'
import { setMutationOwner } from '../../shared/api/mutation-tracker'
import { allowedRoute, normalizePath } from '../router/route-access'

import { useNavigationGuard } from './use-navigation-guard'
import { affectedPaths, nextPath } from './tab-state'
import type { RouteTab, TabAction } from './tab-state'
import { readTabRecords, saveTabPaths } from './tab-storage'

/** 恢复标签只创建位置记录，访问后再挂载对应页面。 */
function createTab(path: string, location?: Location): RouteTab {
  return {
    path,
    version: 0,
    visited: !!location,
    location: location ?? { pathname: path, search: '', hash: '', state: null, key: path },
  }
}
/** 页签及退出保护在 Activity 外层管理，隐藏页面不丢失提交登记。 */
export function useWorkspaceController({
  user,
  onLogout,
}: {
  user: SessionUser
  onLogout: () => Promise<void>
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const current = normalizePath(location.pathname)
  const currentRef = useRef(current)
  currentRef.current = current
  const [tabs, setTabs] = useState<RouteTab[]>(() => {
    const records = readTabRecords(user)
    const paths = records.map((record) => record.path)
    if (allowedRoute(current, user) && !paths.includes(current)) {
      paths.push(current)
    }
    return paths.map((path) => ({
      ...createTab(
        path,
        path === current
          ? location
          : {
              pathname: path,
              search: records.find((record) => record.path === path)?.search ?? '',
              hash: '',
              state: null,
              key: path,
            },
      ),
      visited: path === current,
    }))
  })
  // 异步确认后始终读取最新实例，不使用打开菜单时的过期状态。
  const tabsRef = useRef(tabs)
  tabsRef.current = tabs
  const commandPending = useRef(false)
  // 撤权立即移除缓存实例；重命名和移动保留组件与草稿，未知写入恢复记录不在此清理。
  useEffect(() => {
    setTabs((previous) => {
      const next = previous.filter((tab) => !!allowedRoute(tab.path, user))
      return next.length === previous.length ? previous : next
    })
  }, [user])
  /** 账号、角色、路径及刷新版本共同标识请求所属实例。 */
  const owner = useCallback(
    (path: string, version: number) => {
      return JSON.stringify([user.id, path, version])
    },
    [user.id],
  )
  const { permit, modalContext, messageContext } = useNavigationGuard(tabsRef, owner)
  useLayoutEffect(() => {
    if (!allowedRoute(current, user)) {
      return
    }
    setTabs((previous) => {
      const existing = previous.find((tab) => tab.path === current)
      if (!existing) {
        return [...previous, createTab(current, location)]
      }
      if (existing.visited && existing.location === location) {
        return previous
      }
      return previous.map((tab) =>
        tab.path === current ? { ...tab, visited: true, location } : tab,
      )
    })
  }, [current, location, user])
  const version = tabs.find((tab) => tab.path === current)?.version ?? 0
  useLayoutEffect(() => {
    setMutationOwner(owner(current, version))
    return () => setMutationOwner()
  }, [current, version, owner])
  const pathsKey = JSON.stringify(tabs.map((tab) => [tab.path, tab.location.search]))
  useEffect(() => {
    saveTabPaths(
      user,
      tabsRef.current.map((tab) => tab.path),
      tabsRef.current,
    )
  }, [pathsKey, user])

  /** 一次只执行一个关闭或刷新命令，校验通过后整体应用。 */
  async function perform(target: string, action: TabAction) {
    if (commandPending.current || !tabsRef.current.some((tab) => tab.path === target)) {
      return
    }
    if (action === 'refresh' && currentRef.current !== target) {
      return
    }
    commandPending.current = true
    try {
      const paths = tabsRef.current.map((tab) => tab.path)
      const startedCurrent = currentRef.current
      const affected = affectedPaths(paths, target, action)
      if (action === 'all' && startedCurrent === '/change-password') {
        affected.push('/change-password')
      }
      if (!(await permit(affected))) {
        return
      }
      // 确认期间若通过浏览器返回改变上下文，本次命令作废，避免误删新页面。
      if (
        startedCurrent !== currentRef.current ||
        JSON.stringify(paths) !== JSON.stringify(tabsRef.current.map((tab) => tab.path))
      ) {
        return
      }
      if (action === 'refresh') {
        if (currentRef.current !== target) {
          return
        }
        setTabs((previous) =>
          previous.map((tab) => (tab.path === target ? { ...tab, version: tab.version + 1 } : tab)),
        )
      } else {
        const destination = nextPath(paths, currentRef.current, target, action)
        setTabs((previous) => previous.filter((tab) => !affected.includes(tab.path)))
        if (destination !== currentRef.current) {
          visit(destination)
        }
      }
    } finally {
      commandPending.current = false
    }
  }
  /** 导航恢复该页签允许的查询上下文，例如字典类型，避免切页丢失定位。 */
  function visit(path: string) {
    navigate({
      pathname: path,
      search: tabsRef.current.find((tab) => tab.path === path)?.location.search ?? '',
    })
  }
  /** 密码页不缓存；离开时也执行草稿及提交保护。 */
  async function navigateTo(path: string) {
    // 原生 Select、RangePicker 接收 Escape 后关闭临时浮层，值仍由表单保存。
    const focused = document.activeElement
    if (focused instanceof HTMLElement) {
      if (focused.closest('.ant-select-open') || focused.getAttribute('aria-expanded') === 'true') {
        focused.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }),
        )
      }
      focused.blur()
    }
    if (currentRef.current === '/change-password' && path !== currentRef.current) {
      if (commandPending.current) {
        return
      }
      commandPending.current = true
      try {
        if (await permit(['/change-password'])) {
          visit(path)
        }
      } finally {
        commandPending.current = false
      }
    } else {
      visit(path)
    }
  }
  /** 退出检查所有已挂载页，包括隐藏页面和密码页。 */
  async function requestLogout() {
    if (commandPending.current) {
      return
    }
    commandPending.current = true
    try {
      if (await permit([...tabsRef.current.map((tab) => tab.path), '/change-password'])) {
        await onLogout()
      }
    } finally {
      commandPending.current = false
    }
  }
  return {
    tabs,
    current,
    location,
    version,
    owner,
    perform,
    navigateTo,
    requestLogout,
    modalContext,
    messageContext,
  }
}
