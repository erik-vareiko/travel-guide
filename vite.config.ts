import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages serves the site from /<repo>/ (set by the deploy workflow).
  base: process.env.BASE_PATH ?? '/',
  build: {
    // One page per trip, plus the start page that opens the last one.
    rollupOptions: {
      input: {
        start: resolve(import.meta.dirname, 'index.html'),
        tokyo: resolve(import.meta.dirname, 'tokyo/index.html'),
        thailand: resolve(import.meta.dirname, 'thailand/index.html'),
      },
    },
    // MapLibre (~1 MB) is one shared, cacheable chunk, so the default size warning is noise.
    chunkSizeWarningLimit: 1600,
  },
});
