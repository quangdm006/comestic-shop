import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Khi dev, Vite chuyển mọi request /api sang backend (mặc định localhost:3000).
// Nhờ vậy frontend luôn gọi đường dẫn tương đối /api, giống hệt khi chạy sau
// Ingress trên K8s: không cần ghi cứng địa chỉ backend vào bản build.
const API_TARGET = process.env.API_PROXY_TARGET ?? 'http://localhost:3000'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': { target: API_TARGET, changeOrigin: true } },
  },
})
