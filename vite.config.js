import { defineConfig } from 'vite';

// Relative base so the built files run from any folder: GitHub Pages sub-path,
// a static file host, or `vite preview`.
export default defineConfig({
  base: './',
  build: {
    outDir: 'play',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    assetsInlineLimit: 0,
  },
  server: { port: 5173 },
});
