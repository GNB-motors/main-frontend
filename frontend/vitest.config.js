import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
    // Git changes are absolute paths. Keep Vitest's package/config triggers
    // and include shared test support and CI/compiler configuration.
    forceRerunTriggers: [
      ...configDefaults.forceRerunTriggers,
      '**/{vitest,vite}.config.*',
      '**/src/test/**',
      '**/.github/workflows/**',
      '**/{tsconfig,jsconfig}.json',
    ],
    // CI runs 5k+ tests with coverage on a small shared runner; a test that takes
    // ~50 ms locally hit the 5 s default there (OwnerReportPanel, 30 Nov). Real hangs still fail.
    testTimeout: 15000,
    // Measured, not yet enforced (FRONTEND_AUDIT TEST-4): add thresholds once
    // the baseline is known. `npm run test:coverage` writes coverage/.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/**/*.test.{js,jsx}', 'src/test/**', 'src/pages/landing-page-v2/**'],
      reporter: ['text-summary', 'html', 'json-summary'],
    },
  },
});
