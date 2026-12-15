import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Hostinger serves Freedom Arena from the domain root (freedom-arena.fr/).
  // GitHub Pages keeps its repository subpath for previews.
  base: process.env.VITE_HOSTINGER === 'true'
    ? '/'
    : process.env.GITHUB_ACTIONS
      ? '/freedom-arena/'
      : '/',
  build: {
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app-[hash].js',
        chunkFileNames: 'assets/chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
