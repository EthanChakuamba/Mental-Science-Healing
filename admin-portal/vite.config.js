import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, /api and /media proxy to the backend on :4000 so no CORS is needed.
// In production, host the built files behind the same origin as the API, or set
// VITE_API_BASE to the absolute API URL (see src/api.js).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/media': 'http://localhost:4000',
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
