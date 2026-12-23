import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**', '**/.cache/**', '**/storybook-static/**'] }
  },
  publicDir: 'static',
  build: {
    license: { fileName: 'third-party-licenses.md' },
    target: 'es2022',
    chunkSizeWarningLimit: 1500
  }
});
