import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // 代理目标只供开发服务使用，生产由同源反向代理转发。
  const apiTarget =
    process.env.LITEOMS_API_TARGET ??
    loadEnv(mode, process.cwd(), 'LITEOMS_').LITEOMS_API_TARGET ??
    'http://127.0.0.1:8080'

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api/': {
          target: apiTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api(?=\/)/, ''),
        },
      },
    },
  }
})
