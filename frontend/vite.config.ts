/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/vite.config.ts
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Vite bundler and development server configuration
 * WHY: Configures React plugin, path aliases (@ -> /src), and API proxying
 *      to the FastAPI backend (port 8000 by default).
 * USED BY: vite, npm run dev, npm run build
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Configuration Definition
// ═══════════════════════════════════════════════════════════════════

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const apiProxyTarget = process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: apiProxyTarget,
        changeOrigin: true,
      },
      '/static': {
        target: apiProxyTarget,
        changeOrigin: true,
      },
    },
  },
});
