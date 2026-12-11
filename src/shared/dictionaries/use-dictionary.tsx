import { useTranslation } from 'react-i18next'
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

import { DictionaryStore, setCurrentDictionaryStore, getCurrentDictionaryStore } from './store'
import type { DictionaryState } from './store'

/** Provider 可在测试中注入 Store；作用域字符串由应用层的可信会话构造。 */
export const DictionaryContext = createContext<DictionaryStore | undefined>(undefined)
const EMPTY: DictionaryState = { loading: false, checkedAt: 0 }
const subscribeEmpty = () => () => {}
/** 初始化、焦点版本检查独立于 Activity 页面显隐。 */
export function DictionaryProvider({ scope, children }: { scope: string; children: ReactNode }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [store] = useState(() => new DictionaryStore(scope))
  useEffect(() => {
    setCurrentDictionaryStore(store)
    void store.refresh().catch(() => {})
    const focus = () => {
      if (Date.now() - store.getState().checkedAt > 300000) {
        void store.refresh().catch(() => {})
      }
    }
    window.addEventListener('focus', focus)
    return () => {
      window.removeEventListener('focus', focus)
      store.stop()
      if (getCurrentDictionaryStore() === store) {
        setCurrentDictionaryStore(undefined)
      }
    }
  }, [store])
  return <DictionaryContext value={store}>{children}</DictionaryContext>
}
/** 页面通过订阅读取选项，不自行访问浏览器存储；旧值停用时保留表单输入。 */
export function useDictionary(typeCode: string) {
  const store = useContext(DictionaryContext)
  const state = useSyncExternalStore(
    store?.subscribe ?? subscribeEmpty,
    store?.getState ?? (() => EMPTY),
  )
  const type = store?.getType(typeCode)
  return {
    ...state,
    type,
    options: type?.items.map((item) => ({ label: item.label, value: item.code })) ?? [],
    refresh: () => store?.refresh(true) ?? Promise.resolve(),
  }
}
export function useDictionaryStore() {
  return useContext(DictionaryContext)
}
export function useDictionaryLabel(typeCode: string, code: string) {
  return useDictionary(typeCode).type?.items.find((item) => item.code === code)?.label
}
