import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  createEvaluator,
  isJsonValue as isCoreJson,
  parseExpression,
  rootScope as coreRootScope,
  type Formatter,
} from '../../src/core/index.js';
import {
  evaluate as g6Evaluate,
  parseExpr,
  rootScope as g6RootScope,
  type Formatter as G6Formatter,
} from './engine.js';

const g6Formatters: Record<string, G6Formatter> = {
  currency: (value, options) =>
    typeof value === 'number'
      ? `${typeof options[0] === 'string' ? options[0] : 'USD'} ${value.toFixed(2)}`
      : undefined,
  upper: (value) => (typeof value === 'string' ? value.toUpperCase() : undefined),
};
const coreFormatters = new Map<string, Formatter>(Object.entries(g6Formatters));
const evaluator = createEvaluator({ formatters: coreFormatters });

const paths = fc.constantFrom(
  'a',
  'a.b',
  'items[0].x',
  'items[1]',
  '$root.a',
  '$parent.a',
  '$index',
  '$rows',
  '$count',
  'a[99999]',
  'b',
  'c.d.e',
);

const FUNCTIONS: readonly (readonly [string, number, number])[] = [
  ['add', 2, 4],
  ['sub', 2, 2],
  ['mul', 2, 4],
  ['div', 2, 2],
  ['mod', 2, 2],
  ['round', 1, 2],
  ['abs', 1, 1],
  ['number', 1, 1],
  ['min', 1, 3],
  ['max', 1, 3],
  ['gt', 2, 2],
  ['gte', 2, 2],
  ['lt', 2, 2],
  ['lte', 2, 2],
  ['and', 1, 3],
  ['or', 1, 3],
  ['not', 1, 1],
  ['if', 3, 3],
  ['coalesce', 1, 3],
  ['exists', 1, 1],
  ['isEmpty', 1, 1],
  ['concat', 1, 3],
  ['upper', 1, 1],
  ['lower', 1, 1],
  ['trim', 1, 1],
  ['length', 1, 1],
  ['substr', 2, 3],
  ['sum', 1, 1],
  ['avg', 1, 1],
  ['count', 1, 1],
  ['format', 2, 3],
];

const expressions = fc.letrec<{ expr: unknown }>((tie) => ({
  expr: fc.oneof(
    { depthSize: 'small', maxDepth: 5 },
    fc.constant(null),
    fc.boolean(),
    fc.integer({ min: -100_000, max: 100_000 }),
    fc.integer({ min: -1_000_000, max: 1_000_000 }).map((n) => n / 1000),
    fc.constantFrom('currency', 'upper', 'abc', '12.5', ' x ', ''),
    paths.map((p) => ({ path: p })),
    fc.tuple(paths, tie('expr')).map(([p, fallback]) => ({ path: p, fallback })),
    fc
      .constantFrom(...FUNCTIONS)
      .chain(([fn, min, max]) =>
        fc
          .tuple(
            fc.array(tie('expr'), { minLength: min, maxLength: max }),
            fc.option(tie('expr'), { nil: undefined }),
          )
          .map(([args, of]) => (of === undefined ? { fn, args } : { fn, args, of })),
      ),
  ),
})).expr;

const data = fc.jsonValue().map((value) => {
  const candidate: unknown = value;
  return isCoreJson(candidate) ? candidate : null;
});

function show(value: unknown): string {
  return value === undefined ? 'undefined' : JSON.stringify(value);
}

describe('promoted expression engine versus the G6 proof of concept', () => {
  it('produces identical values for random expressions and data', () => {
    let compared = 0;
    fc.assert(
      fc.property(expressions, data, (expression, input) => {
        const oldParsed = parseExpr(expression);
        const newParsed = parseExpression(expression);
        expect(newParsed.expression === undefined).toBe(oldParsed.expr === undefined);
        if (oldParsed.expr === undefined || newParsed.expression === undefined) return;
        const before = g6Evaluate(oldParsed.expr, g6RootScope(input), { formatters: g6Formatters });
        const after = evaluator.evaluate(newParsed.expression, coreRootScope(input));
        expect(show(after.value)).toBe(show(before.value));
        compared += 1;
      }),
      { numRuns: 1500 },
    );
    expect(compared).toBeGreaterThan(500);
  });
});
