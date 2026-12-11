import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// https://vite.dev/config/
export default defineConfig({
  // Tailwind v4 chạy bằng plugin Vite, không qua postcss.config.js như v3
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    host: true, // cần thiết khi chạy trong Docker
    // Vite 6 chặn Host lạ (lỗi "Blocked request"). Cho phép tên miền demo/triển khai
    // qua biến VITE_ALLOWED_HOSTS (danh sách ngăn cách bằng dấu phẩy). localhost luôn
    // được Vite cho phép sẵn, nên 3 trang tenant chạy localhost không bị ảnh hưởng.
    allowedHosts: (process.env.VITE_ALLOWED_HOSTS ?? 'crmai.id.vn')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    watch: {
      usePolling: true,
      interval: 100,
    },
    proxy: {
      '/api': {
        target: process.env.VITE_GATEWAY_URL ?? 'http://localhost:8080',
        changeOrigin: true,
      },
      '/ai': {
        target: process.env.VITE_GATEWAY_URL ?? 'http://localhost:8080',
        changeOrigin: true,
      },
      '/ws': {
        target: process.env.VITE_GATEWAY_URL ?? 'http://localhost:8080',
        ws: true,
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
})
