import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}', 'tests/integration/**/*.test.{ts,tsx}'],
    exclude: ['node_modules', '.next', 'tests/e2e/**'],
    // next-intl/middleware importe `next/server` sans extension : à inliner pour que
    // Vite le résolve (tests du proxy).
    server: { deps: { inline: ['next-intl'] } },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['lib/**', 'stores/**', 'components/**', 'i18n/**'],
      exclude: ['**/*.d.ts', '**/*.config.*', 'convex/_generated/**', 'node_modules/**'],
    },
  },
});
