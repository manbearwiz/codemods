import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.spec.ts', 'test/**/*.spec.ts'],
    coverage: {
      include: ['packages/*/src/**/*.ts'],
      thresholds: {
        'packages/jscodeshift-ts-satisfies/**': { 100: true },
        // Floors at the current coverage. Raise these as tests are added.
        'packages/jscodeshift-rxjs-first-value-from/**': {
          statements: 98,
          branches: 94,
          functions: 100,
          lines: 98,
        },
        'packages/jscodeshift-take-until-destroyed/**': {
          statements: 98,
          branches: 87,
          functions: 100,
          lines: 98,
        },
      },
    },
  },
});
