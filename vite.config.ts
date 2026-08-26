import { builtinModules } from 'node:module'
import { fileURLToPath } from 'node:url'

import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'
import { defineConfig } from 'vite'

const external = new Set([
  ...builtinModules,
  ...builtinModules.map((moduleName) => `node:${moduleName}`),
  'exifr',
  'sharp',
  'vite',
  'vitepress',
  'vitepress-plugin-metadata-photo-album/node',
  'virtual:metadata-photo-albums',
  'vue',
  'yaml'
])

export default defineConfig({
  plugins: [
    vue(),
    dts({
      entryRoot: 'src',
      insertTypesEntry: true,
      include: ['src'],
      outDir: 'dist',
      tsconfigPath: fileURLToPath(new URL('./tsconfig.json', import.meta.url))
    })
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    lib: {
      entry: {
        index: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
        node: fileURLToPath(new URL('./src/node-entry.ts', import.meta.url))
      },
      formats: ['es'],
      fileName: (_format, entryName) => `${entryName}.js`
    },
    rollupOptions: {
      external: (source) => {
        if (external.has(source)) {
          return true
        }

        return source.startsWith('node:')
      }
    },
    target: 'es2022',
    sourcemap: true
  },
  test: {
    environment: 'jsdom'
  }
})
