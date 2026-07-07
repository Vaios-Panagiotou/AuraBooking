import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'

const certDirectory = path.resolve(__dirname, '../backend/certs')
const keyPath = path.join(certDirectory, 'localhost-key.pem')
const certPath = path.join(certDirectory, 'localhost-cert.pem')
const hasLocalCertificate = fs.existsSync(keyPath) && fs.existsSync(certPath)

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    ...(hasLocalCertificate ? {
      https: {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath),
      },
    } : {}),
    proxy: {
      '/api': {
        target: process.env.VITE_BACKEND_TARGET || 'https://127.0.0.1:8000',
        changeOrigin: true,
        secure: false,
        rewrite: requestPath => requestPath.replace(/^\/api/, ''),
      },
      '/uploads': {
        target: process.env.VITE_BACKEND_TARGET || 'https://127.0.0.1:8000',
        changeOrigin: true,
        secure: false,
      },
    },
  }
})
