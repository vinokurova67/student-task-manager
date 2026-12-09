import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  server: {
    port: 5173,
    strictPort: true,
    proxy: Object.fromEntries(
      ['/api', '/admin', '/static'].map((path) => [
        path,
        {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      ]),
    ),
  },
});
