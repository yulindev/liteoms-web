import type { Location } from 'react-router'

/** 独立路由位置和刷新版本；恢复但未访问的菜单不提前挂载。 */
export interface RouteTab {
  path: string
  version: number
  location: Location
  visited: boolean
}
/** 单页刷新、关闭单页、保留目标页和关闭全部业务页。 */
export type TabAction = 'refresh' | 'close' | 'others' | 'all'

/** 计算受影响的页面集合，保护校验通过后才整体操作。 */
export function affectedPaths(paths: string[], target: string, action: TabAction): string[] {
  if (action === 'refresh') {
    return [target]
  }
  return paths.filter(
    (path) =>
      path !== '/' &&
      (action === 'all' || (action === 'others' ? path !== target : path === target)),
  )
}
/** 当前页关闭后优先左邻、其次右邻、最后工作台。 */
export function nextPath(paths: string[], current: string, target: string, action: TabAction) {
  const removed = affectedPaths(paths, target, action)
  if (action === 'all') {
    return '/'
  }
  if (!removed.includes(current)) {
    return current
  }
  if (action === 'others') {
    return target
  }
  const index = paths.indexOf(current)
  return (
    paths
      .slice(0, index)
      .reverse()
      .find((path) => !removed.includes(path)) ??
    paths.slice(index + 1).find((path) => !removed.includes(path)) ??
    '/'
  )
}
