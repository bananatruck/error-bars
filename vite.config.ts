import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/error-bars/',
  plugins: [react()],
  // The main page at the site's root, and the privacy page.
  build: { outDir: 'dist', sourcemap: true, rolldownOptions: { input: { main: 'index.html', privacy: 'privacy/index.html' } } },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
  },
})
