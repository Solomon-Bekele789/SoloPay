import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],

    server: {
      port: 5173,
      // Dev proxy: forwards /api/* to Laravel so no CORS issues during development
      proxy: {
        '/api': {
          target: env.VITE_API_URL?.replace('/api', '') || 'http://localhost:8000',
          changeOrigin: true,
          secure: false,
        },
      },
    },

    build: {
      // Warn when chunks exceed 500kb
      chunkSizeWarningLimit: 500,
      rollupOptions: {
        output: {
          // Split vendor libraries into separate chunk for better caching
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            pdf: ['jspdf', 'html2canvas'],
          },
        },
      },
    },

    // Make VITE_API_URL available at build time
    define: {
      __API_URL__: JSON.stringify(env.VITE_API_URL || 'http://localhost:8000/api'),
    },
  }
})
