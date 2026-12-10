import { ConfigProvider, Result } from 'antd'
import { Activity, Component, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { PageLifecycleContext } from '../../shared/hooks/page-lifecycle'

/** 单页渲染失败不会销毁其他页签；右键刷新可重新创建实例。 */
class PageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? <Result status="error" title="页面暂时无法展示" subTitle="请右键当前页签，选择刷新后重试。" /> : this.props.children }
}
/** 独立滚动容器及弹层挂载点始终存在；业务 Effect 随 Activity 隐藏清理。 */
export function CachedPage({ active, owner, children }: { active: boolean; owner: string; children: ReactNode }) {
  // 滚动位置只保留在本次页面实例内，不进入浏览器持久存储。
  const root = useRef<HTMLDivElement>(null)
  const scroll = useRef(0)
  useLayoutEffect(() => { if (active && root.current) root.current.scrollTop = scroll.current }, [active])
  return <div ref={root} className="route-page" hidden={!active} data-page-owner={owner} onScroll={(event) => { if (active) scroll.current = event.currentTarget.scrollTop }}>
    <Activity mode={active ? 'visible' : 'hidden'}><PageLifecycleContext value={{ active }}>
      <ConfigProvider getPopupContainer={() => root.current ?? document.body}>
        <div className="route-page-content"><PageErrorBoundary>{children}</PageErrorBoundary></div>
      </ConfigProvider>
    </PageLifecycleContext></Activity>
  </div>
}
