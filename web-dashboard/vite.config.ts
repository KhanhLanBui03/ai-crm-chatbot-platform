import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Vite KHÔNG tự nạp .env vào process.env khi đọc file config này, nên phải gọi loadEnv
  // thủ công — nếu không, VITE_ALLOWED_HOSTS / VITE_GATEWAY_URL đặt trong .env sẽ bị bỏ qua
  // (thêm tên miền demo vẫn bị "Blocked request"). Tiền tố '' = nạp cả biến không có tiền tố VITE_.
  const env = loadEnv(mode, process.cwd(), '')
  const gatewayUrl = env.VITE_GATEWAY_URL ?? 'http://localhost:8080'

  return {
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
      // Widget nhúng trên website doanh nghiệp (tên miền KHÁC) gọi API cross-origin → trình duyệt
      // gửi preflight OPTIONS trước. Mặc định Vite bật cors middleware, nó TỰ trả lời OPTIONS bằng
      // 204 (methods GET,HEAD,PUT,PATCH,POST,DELETE) và KHÔNG chuyển tiếp xuống proxy → thiếu
      // Access-Control-Allow-Origin → trình duyệt chặn, widget báo "không kết nối được máy chủ".
      // Tắt để OPTIONS được proxy xuống gateway — gateway mới là nơi lo CORS cho /api/v1/widget/**
      // theo danh sách tên miền của từng widget (WidgetOriginPolicy). SPA chạy same-origin không cần cors.
      cors: false,
      // Vite 6 chặn Host lạ (lỗi "Blocked request"). Cho phép tên miền demo/triển khai
      // qua biến VITE_ALLOWED_HOSTS (danh sách ngăn cách bằng dấu phẩy). localhost luôn
      // được Vite cho phép sẵn, nên 3 trang tenant chạy localhost không bị ảnh hưởng.
      allowedHosts: (env.VITE_ALLOWED_HOSTS ?? 'crmai.id.vn')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      watch: {
        usePolling: true,
        interval: 100,
      },
      proxy: {
        '/api': {
          target: gatewayUrl,
          changeOrigin: true,
        },
        '/ai': {
          target: gatewayUrl,
          changeOrigin: true,
        },
        '/ws': {
          target: gatewayUrl,
          ws: true,
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: true,
    },
  }
})
