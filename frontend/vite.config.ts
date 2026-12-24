import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    // Frontend calls /api/... and Vite forwards it to FastAPI, so no CORS issues in dev.
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
})
