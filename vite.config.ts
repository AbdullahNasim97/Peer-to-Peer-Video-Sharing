import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    react(),
    // basicSsl() is removed for now to allow easy mobile connection via HTTP
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true, // fail loudly instead of opening another project's page
    // Note: We are using HTTP for the dev server to avoid mobile SSL issues
    proxy: {
      '/socket.io': {
        target: 'https://127.0.0.1:3001',
        ws: true,
        secure: false,
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('error', (err: NodeJS.ErrnoException) => {
            if (err.code === 'ECONNREFUSED') {
              // Gracefully suppress noisy ECONNREFUSED logs while the backend server boots up
              return;
            }
            console.warn('[Vite Proxy Warning]', err.message);
          });
        }
      },
      '/api': {
        target: 'https://127.0.0.1:3001',
        secure: false,
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('error', (err: NodeJS.ErrnoException) => {
            if (err.code === 'ECONNREFUSED') return;
            console.warn('[Vite Proxy Warning]', err.message);
          });
        }
      }
    }
  },
});
