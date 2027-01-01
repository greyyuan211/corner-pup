import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['apps/desktop/tests/electron-launch.test.ts'],
    testTimeout: 30000,
  },
});
