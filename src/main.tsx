import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'

import { t } from './shared/i18n'
import { App } from './app/App'
import { AppProviders } from './app/providers/AppProviders'
import './app/styles.css'

/** 入口只装配运行环境，业务会话及页面状态由应用层管理。 */
const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error(t('找不到应用根节点'))
}
createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AppProviders>
  </StrictMode>,
)
