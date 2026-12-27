import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Forward /api/* to Spring Boot so the app's default API base URL ("/api") reaches the backend.
    // Same-origin requests also let the browser keep the session and XSRF-TOKEN cookies without CORS.
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
});
