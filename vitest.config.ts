import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['tests/backend/**/*.test.ts', 'tests/integrations/**/*.test.ts'],
    testTimeout: 30000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
