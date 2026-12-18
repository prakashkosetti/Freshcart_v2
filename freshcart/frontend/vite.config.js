import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development the React app talks to Django through this proxy, so there
// is no CORS to configure and image URLs "just work".
const backend = process.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': backend,
      '/media': backend,
      '/admin': backend,
      '/static': backend,
    },
  },
  test: { environment: 'node' },
})
