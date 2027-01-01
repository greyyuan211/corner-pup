import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@corner-pup/core': resolve(import.meta.dirname, 'packages/core/src/index.ts'),
      '@corner-pup/art': resolve(import.meta.dirname, 'packages/art/src/index.ts'),
    },
  },
  test: {
    include: [
      'packages/*/tests/**/*.test.ts',
      'apps/*/tests/**/*.unit.test.ts',
    ],
    exclude: ['**/node_modules/**', '**/dist/**', '**/out/**'],
    testTimeout: 30000,
  },
});
