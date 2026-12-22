import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          astronomy: ['astronomy-engine'],
          gsap: ['gsap']
        }
      }
    }
  },
  server: {
    host: '127.0.0.1',
    port: 5173
  }
});
