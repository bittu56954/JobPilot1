import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    watch: {
      ignored: [
        '**/backend/**',
        '**/backend/scratch/**',
        '**/node_modules/**',
      ],
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        secure: false,
        timeout: 180000,
        proxyTimeout: 180000,
        // Suppress built-in noisy ECONNREFUSED terminal logs during server startup/restarts
        onError: (err, req, res) => {
          if (res && typeof res.writeHead === 'function' && !res.headersSent) {
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, message: 'Backend service temporarily unavailable or starting up.' }));
          }
        },
        configure: (proxy, _options) => {
          proxy.on('error', (err, req, res) => {
            if (res && typeof res.writeHead === 'function' && !res.headersSent) {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ success: false, message: 'Backend service temporarily unavailable or starting up.' }));
            }
          });
        }
      }
    }
  },
  build: {
    chunkSizeWarningLimit: 1500,
  }
})
