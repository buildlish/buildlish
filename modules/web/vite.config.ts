import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./"),
      "@website": path.resolve(__dirname, "../website"),
      "@mail": path.resolve(__dirname, "../mail"),
    },
  },
  css: {
    postcss: './postcss.config.js',
  },
  server: {
    port: 5174,
    open: false,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        ws: true,
      },
    },
    fs: {
      // Allow import.meta.glob to access sibling module i18n files
      allow: [path.resolve(__dirname, '..')]
    }
  },
  build: {
    outDir: 'dist/client',
  }
})
