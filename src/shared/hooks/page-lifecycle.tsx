import { createContext, useContext } from 'react'
/** 页面可见性由 Activity 外层提供；业务可据此控制弹层和敏感内容。 */
export const PageLifecycleContext = createContext({ active: true })
/** 独立渲染页面时默认激活，便于原有页面与组件测试复用。 */
export function usePageActive() {
  return useContext(PageLifecycleContext).active
}
