import { describe, expect, it } from 'vitest';
import { formatTable, measure, summarize } from './harness.js';

describe('benchmark harness', () => {
  it('summarizes durations with median, p95 and minimum', () => {
    const stats = summarize('x', [5, 1, 3, 2, 4, 100, 6, 7, 8, 9]);
    expect(stats.samples).toBe(10);
    expect(stats.minMs).toBe(1);
    expect(stats.medianMs).toBe(6);
    expect(stats.p95Ms).toBe(100);
    expect(stats.opsPerSecond).toBeCloseTo(1000 / 6, 5);
  });
  it('measures at least the minimum number of samples', () => {
    let calls = 0;
    const stats = measure('count', () => (calls += 1), {
      warmupRuns: 2,
      minSamples: 5,
      timeBudgetMs: 0,
    });
    expect(stats.samples).toBe(5);
    expect(calls).toBe(7);
  });
  it('aligns table columns', () => {
    expect(
      formatTable([
        ['a', 'bb'],
        ['ccc', 'd'],
      ]),
    ).toBe('a    bb\nccc  d ');
  });
});
