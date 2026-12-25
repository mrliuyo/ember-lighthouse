import { defineConfig } from 'vite';

export default defineConfig({
  // 相對路徑：之後不管放在網域根目錄或子目錄都能開
  base: './',
  server: { port: 5180, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
