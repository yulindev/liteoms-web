import { ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { APP_THEME } from './app/theme'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './app/App'
import 'antd/dist/reset.css'
import './app/app.css'

// 日期控件与 Ant Design 文案统一使用中文。
dayjs.locale('zh-cn')

// 页面根节点由 index.html 提供。
const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('找不到应用根节点')
}

createRoot(rootElement).render(
  <StrictMode>
    <ConfigProvider locale={zhCN} theme={APP_THEME}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ConfigProvider>
  </StrictMode>,
)
