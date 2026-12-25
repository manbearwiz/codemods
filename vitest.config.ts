import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.spec.ts'],
    coverage: {
      include: ['packages/*/src/**/*.ts'],
      thresholds: { 100: true },
    },
  },
});
