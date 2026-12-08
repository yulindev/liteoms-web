import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

/** 使用 DOM 环境验证公共组件和库存页面交互。 */
export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom', setupFiles: ['./tests/setup.ts'], testTimeout: 15000 },
})
