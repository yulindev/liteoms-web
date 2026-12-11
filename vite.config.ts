import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // 代理目标只供开发服务使用，生产由同源反向代理转发。
  const apiTarget =
    process.env.LITEOMS_API_TARGET ??
    loadEnv(mode, process.cwd(), 'LITEOMS_').LITEOMS_API_TARGET ??
    'http://127.0.0.1:8080'

  return {
    // 官方插件在开发与生产构建时按源码生成 Tailwind 工具类。
    plugins: [react(), tailwindcss()],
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
