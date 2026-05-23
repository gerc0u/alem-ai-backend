import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/web/',
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    include: ['mermaid'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/mermaid') || id.includes('node_modules/@mermaid-js')) {
            return 'mermaid-vendor'
          }
        },
      },
    },
  },
  server: {
    proxy: {
      // AlemAI service (expects paths without /api prefix)
      // '/api/ask': {
      //   target: 'http://92.38.48.9:18002',
      //   changeOrigin: true,
      //   rewrite: (path) => path.replace(/^\/api/, ''),
      // },
      // '/api/tools': {
      //   target: 'http://92.38.48.9:18002',
      //   changeOrigin: true,
      //   rewrite: (path) => path.replace(/^\/api/, ''),
      // },
      '/v1/chat': {
        target: 'https://Alem-workspace.gov.kz',
        changeOrigin: true,
        secure: false,
      },
      '/v1/chats': {
        target: 'https://Alem-workspace.gov.kz',
        changeOrigin: true,
        secure: false,
      },
      // SuperApp main backend
      '/api': {
        target: 'https://Alem-workspace.gov.kz',
        changeOrigin: true,
        secure: false,
        ws: true,
      },
    },
  },
})
