import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Built into the main site's dist/ and served at belhal.com/mockup/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/mockup/',
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  server: { host: 'localhost', port: 5181 },
  preview: { host: 'localhost', port: 5182 },
  build: { outDir: '../../dist/mockup', emptyOutDir: true },
})
