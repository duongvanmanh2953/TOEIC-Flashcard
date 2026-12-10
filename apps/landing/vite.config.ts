import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3080,
    proxy: {
      '/_vocabflow_api': {
        target: 'https://app-api.vocalflow.site',
        changeOrigin: true,
        rewrite: (requestPath) => requestPath.replace(/^\/_vocabflow_api/, ''),
      },
    },
  },
  esbuild: {
    legalComments: 'none',
  },
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('react-dom') || id.includes('react')) return 'vendor-react';
          }
        },
      },
    },
  },
});
