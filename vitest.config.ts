import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

import viteConfig from './vite.config'

export default defineConfig({
  ...viteConfig,
  resolve: {
    alias: {
      'virtual:metadata-photo-albums': fileURLToPath(
        new URL('./tests/fixtures/virtual-module.ts', import.meta.url)
      )
    }
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,vue}']
    }
  }
})
