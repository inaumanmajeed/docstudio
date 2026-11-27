import { describe, expect, it } from 'vitest';
import { canonicalize } from './canonical.js';
import { hashValue } from './hash.js';
import { generateTemplate } from './template-generator.fixture.js';

function medianMs(run: () => void, samples = 7): number {
  run();
  const durations: number[] = [];
  for (let i = 0; i < samples; i += 1) {
    const started = performance.now();
    run();
    durations.push(performance.now() - started);
  }
  durations.sort((a, b) => a - b);
  return durations[Math.floor(durations.length / 2)] ?? Number.POSITIVE_INFINITY;
}

const budgets: readonly [string, number, number][] = [
  ['small template (259 nodes)', 3, 50],
  ['realistic template (1,555 nodes)', 4, 100],
  ['large template (9,331 nodes)', 5, 500],
  ['stress template (55,987 nodes)', 6, 3000],
];

describe('M1 performance budgets (CI runners may be several times slower than a laptop)', () => {
  for (const [label, depth, budgetMs] of budgets) {
    it(`hashes the ${label} within ${String(budgetMs)} ms`, () => {
      const { template } = generateTemplate(depth);
      const hashMs = medianMs(() => void hashValue(template));
      const canonicalMs = medianMs(() => void canonicalize(template));
      expect(hashMs).toBeLessThan(budgetMs);
      expect(canonicalMs).toBeLessThan(budgetMs);
    });
  }
  it('keeps hashing linear: 6x the nodes costs no more than 12x the time', () => {
    const small = generateTemplate(4).template;
    const large = generateTemplate(5).template;
    const smallMs = medianMs(() => void hashValue(small));
    const largeMs = medianMs(() => void hashValue(large));
    expect(largeMs / Math.max(smallMs, 0.01)).toBeLessThan(12);
  });
});
