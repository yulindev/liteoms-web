import { App as AntApp, ConfigProvider, theme } from 'antd'
import { StyleProvider } from '@ant-design/cssinjs'
import zhCN from 'antd/locale/zh_CN'
import enUS from 'antd/locale/en_US'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { i18next, LANGUAGE_KEY, readLanguage } from '../../shared/i18n'
import { ThemeProvider, useAppTheme } from '../theme/ThemeProvider'
import { APP_THEME } from '../theme'

/** 主题、组件语言、日期语言与文档语言统一装配。 */
function ComponentProviders({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation()
  const { dark } = useAppTheme()
  const english = i18n.language === 'en-US'
  useEffect(() => {
    dayjs.locale(english ? 'en' : 'zh-cn')
    document.documentElement.lang = english ? 'en' : 'zh-CN'
  }, [english])
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === LANGUAGE_KEY || event.key === null) {
        void i18next.changeLanguage(readLanguage())
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  return (
    <StyleProvider layer>
      <ConfigProvider
        locale={english ? enUS : zhCN}
        theme={{ ...APP_THEME, algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm }}
      >
        <AntApp className="h-full">{children}</AntApp>
      </ConfigProvider>
    </StyleProvider>
  )
}
export function AppProviders({ children }: { children: ReactNode }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  return (
    <ThemeProvider>
      <ComponentProviders>{children}</ComponentProviders>
    </ThemeProvider>
  )
}
