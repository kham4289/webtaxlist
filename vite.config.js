import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // The EZApp API sends no CORS headers, so the browser calls it through this site.
      // On the Ubuntu server, Nginx does the same job with `location /api/ezapp/`.
      '/api/ezapp': {
        target: 'http://172.28.14.195:3100',
        changeOrigin: true,
      },
      // SMS import API (send SMS page). `vite preview` (pm2) uses this proxy too.
      '/api/sms': {
        target: 'http://192.168.43.139:9000',
        changeOrigin: true,
      },
    },
  },
})
