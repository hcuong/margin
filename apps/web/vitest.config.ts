import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts so tests skip the Cloudflare and Start plugins.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'jsdom',
    // Lets Testing Library register its afterEach cleanup between tests.
    globals: true,
  },
})
