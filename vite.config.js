import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { cpSync, lstatSync } from 'node:fs'
import { prepare } from './scripts/setup-face-engines.mjs'
import { browserProjection } from './scripts/product-import/browser-projection.mjs'
import { restrictedImage } from './src/data/products.js'
import { resolve, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const apiTarget = process.env.YAS_API_TARGET || 'http://127.0.0.1:8787'

export default defineConfig({
  // Ignored QA copies have their own original workbooks and must run from their own root.
  test: { maxWorkers: 4, exclude: ['**/node_modules/**', '**/.git/**', '**/.qa/**'] },
  define: { __YAS_LOCAL_VISION__: JSON.stringify(process.env.YAS_BUILD_LOCAL_VISION === '1') },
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
    async writeBundle({dir}) {
      if (!dir) return
      const source=resolve(root,'public')
      cpSync(source, dir, {recursive:true, filter(file) {
        const name=relative(source,file).replaceAll('\\','/')
        if (!name) return true
        if (restrictedImage(name) || /(^|\/)\./.test(name)) return false
        const stat=lstatSync(file)
        if (stat.isDirectory()) return /^(assets|products)(\/|$)/.test(name)
        return stat.isFile() && (name==='favicon.svg' || /^products\/[^/]+\/cover\.webp$/.test(name)
          || /^assets\/(doodles|home|logo|skin-guide|social)\/.+\.(svg|webp|png|jpg)$/.test(name))
      }})
      if (process.env.YAS_BUILD_LOCAL_VISION==='1') await prepare(resolve(dir,'models/mediapipe'))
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
