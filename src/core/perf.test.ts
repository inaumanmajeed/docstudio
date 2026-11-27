import { describe, expect, it } from 'vitest';
import { canonicalize } from './canonical.js';
import { createEvaluator } from './expr/evaluate.js';
import { parseExpression } from './expr/parse.js';
import type { JsonValue } from './json.js';
import { hashValue } from './hash.js';
import { normalizeLimits } from './limits.js';
import { validateTemplateStructure } from './validation/structure.js';

const relaxed = normalizeLimits({ maxTemplateNodes: 20_000 }).limits;
import { corruptFirstChild } from './json-test-helpers.fixture.js';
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

describe('M2 structural validation budgets', () => {
  const budgets: readonly [string, number, number][] = [
    ['small template (259 nodes)', 3, 100],
    ['realistic template (1,555 nodes)', 4, 250],
    ['large template (9,331 nodes)', 5, 2000],
  ];
  for (const [label, depth, budgetMs] of budgets) {
    it(`validates the ${label} within ${String(budgetMs)} ms`, () => {
      const { template } = generateTemplate(depth);
      expect(validateTemplateStructure(template, { limits: relaxed }).valid).toBe(true);
      expect(
        medianMs(() => void validateTemplateStructure(template, { limits: relaxed }), 5),
      ).toBeLessThan(budgetMs);
    });
  }
  it('keeps validation near-linear: 6x the nodes costs no more than 12x the time', () => {
    const small = generateTemplate(4).template;
    const large = generateTemplate(5).template;
    const smallMs = medianMs(() => void validateTemplateStructure(small, { limits: relaxed }), 5);
    const largeMs = medianMs(() => void validateTemplateStructure(large, { limits: relaxed }), 3);
    expect(largeMs / Math.max(smallMs, 0.01)).toBeLessThan(12);
  });
  it('reports a single error in a realistic template within 500 ms', () => {
    const broken = corruptFirstChild(generateTemplate(4).template);
    expect(validateTemplateStructure(broken).valid).toBe(false);
    expect(medianMs(() => void validateTemplateStructure(broken), 3)).toBeLessThan(500);
  });
});

describe('M3 expression budgets', () => {
  const rows: JsonValue[] = [];
  for (let i = 0; i < 100_000; i += 1) {
    rows.push({
      quantity: (i % 9) + 1,
      price: `${String((i * 37) % 500)}.${String(10 + (i % 90))}`,
    });
  }
  const lineTotal = {
    fn: 'round',
    args: [
      { fn: 'mul', args: [{ path: 'quantity' }, { fn: 'number', args: [{ path: 'price' }] }] },
      2,
    ],
  };

  it('evaluates a per-row expression over 100,000 rows within 1,000 ms', () => {
    const expression = parseExpression(lineTotal).expression;
    if (expression === undefined) throw new Error('parse failed');
    const evaluator = createEvaluator();
    const root: JsonValue = { rows };
    expect(
      medianMs(() => {
        for (const row of rows) evaluator.evaluate(expression, { root, current: row });
      }, 3),
    ).toBeLessThan(1000);
  });
  it('evaluates a footer aggregate over 100,000 rows within 1,000 ms', () => {
    const expression = parseExpression({
      fn: 'sum',
      args: [{ path: '$rows' }],
      of: lineTotal,
    }).expression;
    if (expression === undefined) throw new Error('parse failed');
    const evaluator = createEvaluator();
    const root: JsonValue = { rows };
    const result = evaluator.evaluate(expression, { root, current: root, rows });
    expect(result.diagnostics).toEqual([]);
    expect(typeof result.value).toBe('number');
    expect(
      medianMs(() => void evaluator.evaluate(expression, { root, current: root, rows }), 3),
    ).toBeLessThan(1000);
  });
  it('parses 10,000 invoice-sized expressions within 1,000 ms', () => {
    expect(
      medianMs(() => {
        for (let i = 0; i < 10_000; i += 1)
          parseExpression({ fn: 'sum', args: [{ path: '$rows' }], of: lineTotal });
      }, 3),
    ).toBeLessThan(1000);
  });
  it('keeps aggregate evaluation linear: 10x the rows costs no more than 20x the time', () => {
    const expression = parseExpression({
      fn: 'sum',
      args: [{ path: '$rows' }],
      of: lineTotal,
    }).expression;
    if (expression === undefined) throw new Error('parse failed');
    const evaluator = createEvaluator();
    const small = rows.slice(0, 10_000);
    const run = (list: JsonValue[]) =>
      medianMs(
        () => void evaluator.evaluate(expression, { root: null, current: null, rows: list }),
        5,
      );
    expect(run(rows) / Math.max(run(small), 0.01)).toBeLessThan(20);
  });
});
