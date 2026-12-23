import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import {
  securityHeaders,
  productionSecurityHeaders
} from './config/securityHeaders.ts'

export default defineConfig({
  plugins: [react()],

  server: {
    port: 5173,
    strictPort: true,
    headers: securityHeaders,

    proxy: {
      '/api': {
        target: 'https://localhost:7201',
        changeOrigin: true,
        secure: false
      },
      '/health': {
        target: 'https://localhost:7201',
        changeOrigin: true,
        secure: false
      }
    }
  },

  preview: {
    port: 5173,
    strictPort: true,
    headers: productionSecurityHeaders
  },

  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],

    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts']
    }
  }
})