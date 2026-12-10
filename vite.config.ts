import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Hashed, URL-safe asset names (the music file's name has spaces and parentheses).
        assetFileNames: (asset) => {
          const base = (asset.names?.[0] ?? 'asset').replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
          return `assets/${base || 'asset'}-[hash][extname]`
        },
      },
    },
  },
})
