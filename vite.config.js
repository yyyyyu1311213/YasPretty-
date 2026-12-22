import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { cpSync } from 'node:fs'
import { browserProjection } from './scripts/product-import/browser-projection.mjs'
import { restrictedImage } from './src/data/products.js'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const apiTarget = process.env.YAS_API_TARGET || 'http://127.0.0.1:8787'

export default defineConfig({
  // Ignored QA copies have their own original workbooks and must run from their own root.
  test: { maxWorkers: 4, exclude: ['**/node_modules/**', '**/.git/**', '**/.qa/**'] },
  cacheDir: process.env.YAS_FACE_COMPARISON === '1' ? '.runtime/vite-comparison' : 'node_modules/.vite',
  plugins: [!process.env.VITEST && browserProjection(), react(), {
    name:'product-media-policy',
    configureServer(server) {
      server.middlewares.use((req,res,next)=>{
        if (!restrictedImage(req.url)) return next()
        res.statusCode=404
        res.end()
      })
    },
    writeBundle({dir}) {
      if (dir) cpSync(resolve(root,'public'), dir, {recursive:true, filter:file=>!restrictedImage(file)})
    },
  }],
  build: {
    copyPublicDir:false,
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        beautyShop: resolve(root, 'beauty-shop-3d.html'),
      },
    },
  },
  server: {
    watch: {
      ignored: ['**/.qa/**', '**/.qa-*/**', '**/chrome-qa*/**'],
    },
    proxy: {
      '/api': apiTarget,
      '/proxy': apiTarget,
      '/memory': apiTarget,
    },
  },
})
