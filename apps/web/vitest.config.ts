import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts so tests skip the Cloudflare and Start plugins.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'jsdom',
  },
})
