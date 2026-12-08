import { ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './app/App'
import 'antd/dist/reset.css'
import './app/app.css'

// 页面根节点由 index.html 提供。
const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('找不到应用根节点')
}

createRoot(rootElement).render(
  <StrictMode>
    <ConfigProvider locale={zhCN}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ConfigProvider>
  </StrictMode>,
)
