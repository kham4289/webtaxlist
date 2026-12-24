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
        target: 'http://172.28.14.31:9000',
        changeOrigin: true,
      },
      // Master SIM credit of each bank (PHP API, no CORS headers):
      // /api/mastersim/checkmaster_credit.php -> http://10.30.6.94:7878/provitioning/checkmaster_credit.php
      '/api/mastersim': {
        target: 'http://10.30.6.94:7878',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/mastersim/, '/provitioning'),
      },
    },
  },
})
