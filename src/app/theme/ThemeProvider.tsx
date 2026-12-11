import { useTranslation } from 'react-i18next'
import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'

/** 主题偏好持久保存，系统主题只在 system 模式下生效。 */
export type ThemeMode = 'light' | 'dark' | 'system'
export const THEME_KEY = 'liteoms.theme.v1'
export function readTheme(): ThemeMode {
  try {
    const value = localStorage.getItem(THEME_KEY)
    if (value === 'light' || value === 'dark' || value === 'system') {
      return value
    }
  } catch {
    /* 存储降级。 */
  }
  return 'light'
}
const ThemeContext = createContext<{
  mode: ThemeMode
  dark: boolean
  setMode: (mode: ThemeMode) => void
}>({ mode: 'light', dark: false, setMode: () => {} })
/** 仅装配偏好，不给工作区设置主题相关 key，保证编辑实例不被销毁。 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [mode, setModeState] = useState<ThemeMode>(readTheme)
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  )
  const dark = mode === 'dark' || (mode === 'system' && systemDark)
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const changed = () => setSystemDark(media.matches)
    changed()
    media.addEventListener('change', changed)
    return () => media.removeEventListener('change', changed)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [dark])
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === THEME_KEY || event.key === null) {
        setModeState(readTheme())
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  function setMode(value: ThemeMode) {
    setModeState(value)
    try {
      localStorage.setItem(THEME_KEY, value)
    } catch {
      /* 内存降级。 */
    }
  }
  return <ThemeContext value={{ mode, dark, setMode }}>{children}</ThemeContext>
}
export const useAppTheme = () => useContext(ThemeContext)
