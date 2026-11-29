import { defineConfig } from 'vitest/config';

const PERFORMANCE = [
  'src/core/perf.test.ts',
  'src/core/validation/hostile.test.ts',
  'tests/hostile-compile.test.ts',
  'tests/host/performance.test.ts',
  'tests/designer/performance.browser.test.ts',
  'tests/designer/inspector-performance.browser.test.ts',
];

export default defineConfig({
  test: {
    testTimeout: 60_000,
    hookTimeout: 60_000,
    environment: 'node',
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: [
            'src/**/*.test.ts',
            'src/**/*.test.tsx',
            'validation/**/*.test.ts',
            'tests/**/*.test.ts',
            'scripts/**/*.test.ts',
          ],
          exclude: ['**/node_modules/**', ...PERFORMANCE],
        },
      },
      {
        extends: true,
        test: {
          name: 'performance',
          include: PERFORMANCE,
          fileParallelism: false,
        },
      },
    ],
  },
});
