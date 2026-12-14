import { message, Modal } from 'antd'
import { useEffect } from 'react'
import type { RefObject } from 'react'

import { mutationCount } from '../../shared/api/mutation-tracker'
import { t } from '../../shared/i18n'

import type { RouteTab } from './tab-state'

/** 在 Activity 外统一检查草稿与在途写入，确认之后再次校验。 */
export function useNavigationGuard(
  tabsRef: RefObject<RouteTab[]>,
  owner: (path: string, version: number) => string,
) {
  const [modal, modalContext] = Modal.useModal()
  const [feedback, messageContext] = message.useMessage()
  /** 任一受影响页面正在提交，就禁止整批销毁。 */
  function busy(paths: string[]) {
    return paths.some(
      (path) =>
        mutationCount(owner(path, tabsRef.current.find((tab) => tab.path === path)?.version ?? 0)) >
        0,
    )
  }
  /** 草稿标记保留在缓存 DOM 中，不依赖隐藏时会被清理的 Effect。 */
  function dirty(paths: string[]) {
    const owners = paths.map((path) =>
      owner(path, tabsRef.current.find((tab) => tab.path === path)?.version ?? 0),
    )
    return [...document.querySelectorAll<HTMLElement>('[data-page-owner]')].some(
      (node) =>
        owners.includes(node.dataset.pageOwner ?? '') &&
        !!node.querySelector('[data-page-dirty="true"]'),
    )
  }
  /** 确认之后再次检查提交状态，避免等待期间新发起的写请求被销毁。 */
  async function permit(paths: string[], intent?: 'logout') {
    // 退出覆盖整个工作区，确认结束时重新读取页签，防止遗漏新进入的页面。
    const affected = () => (intent === 'logout' ? tabsRef.current.map((tab) => tab.path) : paths)
    if (busy(affected())) {
      void feedback.warning(t('有操作正在提交，请等待完成后重试。'))
      return false
    }
    const hasDrafts = dirty(affected())
    if (
      (intent === 'logout' || hasDrafts) &&
      !(await modal.confirm({
        title: t(intent === 'logout' ? 'logout.confirmTitle' : '放弃未保存的编辑？'),
        content: t(
          intent === 'logout'
            ? hasDrafts
              ? 'logout.dirtyDescription'
              : 'logout.description'
            : '此操作会清除受影响页面的编辑草稿。',
        ),
        okText: t(intent === 'logout' ? 'logout.confirmAction' : '放弃并继续'),
        cancelText: t(intent === 'logout' ? '取消' : '保留编辑'),
        okButtonProps: { danger: intent === 'logout' },
        focusable: { autoFocusButton: intent === 'logout' ? 'cancel' : 'ok' },
      }))
    ) {
      return false
    }
    if (busy(affected())) {
      void feedback.warning(t('有操作正在提交，请等待完成后重试。'))
      return false
    }
    return true
  }
  useEffect(() => {
    /** 浏览器刷新/关闭无法使用异步确认，交给原生离开提示保护未完成操作。 */
    function beforeUnload(event: BeforeUnloadEvent) {
      const paths = tabsRef.current.map((tab) => tab.path)
      if (busy(paths) || dirty(paths)) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  })
  return { permit, feedback, modalContext, messageContext }
}
