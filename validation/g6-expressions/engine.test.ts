import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LIMITS,
  evaluate,
  isJsonValue,
  parseExpr,
  rootScope,
  type Evaluation,
  type Formatter,
  type JsonValue,
} from './engine.js';
import invoiceFixture from './invoice.fixture.json' with { type: 'json' };

const formatters: Record<string, Formatter> = {
  currency: (value, options) =>
    typeof value === 'number'
      ? `${typeof options[0] === 'string' ? options[0] : 'USD'} ${value.toFixed(2)}`
      : undefined,
  upper: (value) => (typeof value === 'string' ? value.toUpperCase() : undefined),
};

function run(expression: unknown, data: JsonValue = invoiceFixture): Evaluation {
  const parsed = parseExpr(expression);
  if (parsed.expr === undefined) {
    throw new Error(`parse failed: ${JSON.stringify(parsed.diagnostics)}`);
  }
  return evaluate(parsed.expr, rootScope(data), { formatters });
}

const path = (p: string): { path: string } => ({ path: p });
const call = (fn: string, ...args: unknown[]): { fn: string; args: unknown[] } => ({ fn, args });

describe('arithmetic', () => {
  it('adds, subtracts, multiplies and divides', () => {
    expect(run(call('add', 1, 2, 3)).value).toBe(6);
    expect(run(call('sub', 10, 4)).value).toBe(6);
    expect(run(call('mul', 2, 3.5)).value).toBe(7);
    expect(run(call('div', 9, 3)).value).toBe(3);
    expect(run(call('mod', 10, 4)).value).toBe(2);
    expect(run(call('abs', -4)).value).toBe(4);
  });
  it('rounds half away from zero with decimal accuracy', () => {
    expect(run(call('round', 1.005, 2)).value).toBe(1.01);
    expect(run(call('round', 2.5)).value).toBe(3);
    expect(run(call('round', -2.5)).value).toBe(-3);
    expect(run(call('round', 300.999, 2)).value).toBe(301);
  });
  it('reports division by zero as a diagnostic, not an exception', () => {
    const result = run(call('div', 1, 0));
    expect(result.value).toBeUndefined();
    expect(result.diagnostics.map((d) => d.code)).toEqual(['DIVISION_BY_ZERO']);
    expect(run(call('mod', 1, 0)).diagnostics[0]?.code).toBe('DIVISION_BY_ZERO');
  });
  it('reports type errors for non-numeric operands', () => {
    const result = run(call('add', 1, 'two'));
    expect(result.value).toBeUndefined();
    expect(result.diagnostics[0]?.code).toBe('TYPE_ERROR');
  });
  it('propagates missing operands silently', () => {
    const result = run(call('mul', path('items[3].price'), 2));
    expect(result.value).toBeUndefined();
    expect(result.diagnostics).toEqual([]);
  });
  it('converts numeric strings only through the explicit number function', () => {
    expect(run(call('number', path('items[2].price'))).value).toBe(49.99);
    expect(run(call('number', 'abc')).diagnostics[0]?.code).toBe('TYPE_ERROR');
    expect(run(call('add', path('items[2].price'), 1)).diagnostics[0]?.code).toBe('TYPE_ERROR');
  });
});

describe('comparison and logic', () => {
  it('compares numbers and strings', () => {
    expect(run(call('gt', 3, 2)).value).toBe(true);
    expect(run(call('lte', 'a', 'b')).value).toBe(true);
    expect(run(call('eq', path('customer.name'), 'John Doe')).value).toBe(true);
    expect(run(call('ne', path('customer.name'), 'John Doe')).value).toBe(false);
    expect(run(call('gt', 1, 'a')).diagnostics[0]?.code).toBe('TYPE_ERROR');
  });
  it('evaluates and, or, not with defined truthiness and short-circuiting', () => {
    expect(run(call('and', true, 1, 'x')).value).toBe(true);
    expect(run(call('and', true, 0)).value).toBe(false);
    expect(run(call('or', false, '', call('gt', 2, 1))).value).toBe(true);
    expect(run(call('not', path('allergies'))).value).toBe(true);
    expect(run(call('or', true, call('div', 1, 0))).diagnostics).toEqual([]);
  });
  it('supports membership and containment', () => {
    expect(run(call('contains', path('customer.address'), 'York')).value).toBe(true);
    expect(run(call('in', 'b', path('items'))).value).toBe(false);
  });
});

describe('conditionals, fallbacks and missing values', () => {
  it('selects with if and coalesce', () => {
    expect(run(call('if', call('gt', 2, 1), 'yes', 'no')).value).toBe('yes');
    expect(run(call('coalesce', path('customer.phone'), path('customer.name'))).value).toBe(
      'John Doe',
    );
  });
  it('applies path fallbacks only when the value is missing', () => {
    expect(run({ path: 'customer.phone', fallback: 'n/a' }).value).toBe('n/a');
    expect(run({ path: 'customer.name', fallback: 'n/a' }).value).toBe('John Doe');
  });
  it('distinguishes missing, empty and present', () => {
    expect(run(call('exists', path('customer.phone'))).value).toBe(false);
    expect(run(call('isEmpty', path('invoice.notes'))).value).toBe(true);
    expect(run(call('isEmpty', path('allergies'))).value).toBe(true);
    expect(run(call('isEmpty', path('items'))).value).toBe(false);
  });
});

describe('aggregates', () => {
  const lineTotal = call('mul', path('quantity'), call('number', path('price')));
  it('counts, sums, averages and finds extremes over arrays', () => {
    const numbers: JsonValue = { values: [4, 8, 6] };
    expect(run(call('count', path('values')), numbers).value).toBe(3);
    expect(run(call('sum', path('values')), numbers).value).toBe(18);
    expect(run(call('avg', path('values')), numbers).value).toBe(6);
    expect(run(call('min', path('values')), numbers).value).toBe(4);
    expect(run(call('max', path('values')), numbers).value).toBe(8);
  });
  it('treats empty arrays as zero sum and undefined average', () => {
    expect(run(call('sum', path('allergies'))).value).toBe(0);
    expect(run(call('avg', path('allergies'))).value).toBeUndefined();
    expect(run(call('count', path('allergies'))).value).toBe(0);
  });
  it('evaluates a per-item expression in item scope and skips missing items', () => {
    const result = run({ fn: 'sum', args: [path('items')], of: lineTotal });
    expect(result.value).toBeCloseTo(550.989, 6);
    expect(result.diagnostics).toEqual([]);
  });
  it('counts items matching a predicate', () => {
    expect(
      run({ fn: 'count', args: [path('items')], of: call('gt', path('quantity'), 1) }).value,
    ).toBe(3);
  });
  it('reaches parent and root scopes from inside an aggregate', () => {
    const result = run({
      fn: 'sum',
      args: [path('items')],
      of: call('mul', path('quantity'), path('$root.invoice.taxRate')),
    });
    expect(result.value).toBeCloseTo(1, 10);
    const index = run({ fn: 'sum', args: [path('items')], of: path('$index') });
    expect(index.value).toBe(6);
  });
});

describe('invoice calculations', () => {
  it('computes line totals, subtotal, tax and total with currency formatting', () => {
    const lineTotal = call('mul', path('quantity'), call('number', path('price')));
    const subtotal = call('round', { fn: 'sum', args: [path('items')], of: lineTotal }, 2);
    const tax = call('round', call('mul', subtotal, path('invoice.taxRate')), 2);
    const total = call('sub', call('add', subtotal, tax), path('invoice.discount'));
    expect(run(subtotal).value).toBe(550.99);
    expect(run(tax).value).toBe(55.1);
    expect(run(total).value).toBeCloseTo(601.09, 10);
    expect(run(call('format', 'currency', call('round', total, 2), 'USD')).value).toBe(
      'USD 601.09',
    );
  });
  it('computes a per-row value and a footer aggregate over rows', () => {
    const rowTotal = call('round', call('mul', path('quantity'), call('number', path('price'))), 2);
    const rows = fixtureItems();
    const first = rows[0];
    expect(first).toBeDefined();
    if (first === undefined) return;
    const parsedRow = parseExpr(rowTotal);
    const parsedFooter = parseExpr({ fn: 'sum', args: [path('$rows')], of: rowTotal });
    if (parsedRow.expr === undefined || parsedFooter.expr === undefined)
      throw new Error('parse failed');
    const rowScope = { root: invoiceFixture, current: first, index: 0, rows };
    expect(evaluate(parsedRow.expr, rowScope).value).toBe(200);
    expect(evaluate(parsedFooter.expr, rowScope).value).toBeCloseTo(551, 0);
  });
  it('drives conditional visibility and conditional style', () => {
    expect(run(call('not', call('isEmpty', path('allergies')))).value).toBe(false);
    expect(run(call('if', call('gt', 601.09, 1000), 'red', 'black')).value).toBe('black');
    expect(run(call('exists', path('customer.address'))).value).toBe(true);
  });
  it('reports an unknown formatter instead of throwing', () => {
    const result = run(call('format', 'constructor', 1));
    expect(result.value).toBeUndefined();
    expect(result.diagnostics[0]?.code).toBe('UNKNOWN_FORMATTER');
  });
});

function fixtureItems(): JsonValue[] {
  const items: JsonValue = invoiceFixture.items;
  return Array.isArray(items) ? items : [];
}

describe('security', () => {
  it('rejects unknown functions at parse time, including host-object names', () => {
    for (const name of ['eval', 'Function', 'constructor', '__proto__', 'toString', 'require']) {
      const parsed = parseExpr({ fn: name, args: [1] });
      expect(parsed.expr).toBeUndefined();
      expect(parsed.diagnostics[0]?.code).toBe('UNKNOWN_FUNCTION');
    }
  });
  it('treats code-looking strings as inert literals', () => {
    const text = 'process.exit(1); (() => globalThis.hacked = 1)()';
    expect(run(text).value).toBe(text);
    expect(run(call('concat', text, '!')).value).toBe(`${text}!`);
    expect(Reflect.has(globalThis, 'hacked')).toBe(false);
  });
  it('rejects prototype path segments and never reads inherited properties', () => {
    for (const p of [
      '__proto__.polluted',
      'constructor.name',
      'customer.__proto__',
      'items[0].constructor',
      'a.prototype',
    ]) {
      const result = run(path(p));
      expect(result.value).toBeUndefined();
      expect(result.diagnostics[0]?.code).toBe('UNSAFE_PATH');
    }
    expect(run(path('customer.toString')).value).toBeUndefined();
    expect(run(path('customer.hasOwnProperty')).value).toBeUndefined();
    expect(Object.keys(Object.prototype)).toEqual([]);
  });
  it('rejects malformed paths with a dedicated diagnostic', () => {
    for (const p of ['.a', 'a..b', 'a[', 'a[x]', 'a[1', '[]']) {
      const result = run(path(p));
      expect(result.value).toBeUndefined();
      expect(result.diagnostics[0]?.code).toBe('INVALID_PATH');
    }
    expect(parseExpr({ path: '' }).expr).toBeUndefined();
  });
  it('rejects unexpected keys and wrong shapes', () => {
    expect(parseExpr({ fn: 'add', args: [1, 2], extra: true }).expr).toBeUndefined();
    expect(parseExpr({ path: 'a', fn: 'add' }).expr).toBeUndefined();
    expect(parseExpr({ nothing: true }).expr).toBeUndefined();
    expect(parseExpr([1, 2]).expr).toBeUndefined();
    expect(parseExpr({ fn: 'add', args: 'no' }).expr).toBeUndefined();
    expect(parseExpr({ fn: 'add', args: [1] }).diagnostics[0]?.code).toBe('ARITY');
    expect(parseExpr(Number.NaN).expr).toBeUndefined();
  });
  it('bounds nesting depth', () => {
    let deep: unknown = 1;
    for (let i = 0; i < 100; i += 1) deep = call('add', deep, 1);
    const parsed = parseExpr(deep);
    expect(parsed.expr).toBeUndefined();
    expect(parsed.diagnostics[0]?.code).toBe('LIMIT_EXCEEDED');
  });
  it('bounds node count', () => {
    const wide = call(
      'add',
      ...Array.from({ length: 64 }, () => call('add', ...Array.from({ length: 64 }, () => 1))),
    );
    expect(parseExpr(wide).expr).toBeUndefined();
  });
  it('bounds input size, array length and evaluation steps', () => {
    expect(parseExpr('x'.repeat(DEFAULT_LIMITS.maxStringLength + 1)).expr).toBeUndefined();
    const big: JsonValue = { values: new Array<number>(DEFAULT_LIMITS.maxArrayLength + 1).fill(1) };
    expect(run(call('sum', path('values')), big).diagnostics[0]?.code).toBe('LIMIT_EXCEEDED');
    const parsed = parseExpr({
      fn: 'sum',
      args: [path('values')],
      of: call('add', path('$index'), 1),
    });
    if (parsed.expr === undefined) throw new Error('parse failed');
    const data: JsonValue = { values: new Array<number>(1000).fill(1) };
    const limited = evaluate(parsed.expr, rootScope(data), {
      limits: { ...DEFAULT_LIMITS, maxSteps: 100 },
    });
    expect(limited.value).toBeUndefined();
    expect(limited.diagnostics.some((d) => d.code === 'LIMIT_EXCEEDED')).toBe(true);
  });
  it('does not mutate its input data', () => {
    const before = JSON.stringify(invoiceFixture);
    run({ fn: 'sum', args: [path('items')], of: call('mul', path('quantity'), 2) });
    expect(JSON.stringify(invoiceFixture)).toBe(before);
  });
});

const jsonData: fc.Arbitrary<JsonValue> = fc.jsonValue().map((value) => {
  const candidate: unknown = value;
  return isJsonValue(candidate) ? candidate : null;
});

const pathArb = fc.constantFrom(
  'a',
  'a.b',
  'items[0].x',
  'items[1]',
  '$root.a',
  '$parent.a',
  '$index',
  '$rows',
  '__proto__.a',
  'constructor',
  'a[99999]',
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
  ['eq', 2, 2],
  ['gt', 2, 2],
  ['and', 1, 3],
  ['or', 1, 3],
  ['not', 1, 1],
  ['if', 3, 3],
  ['coalesce', 1, 3],
  ['exists', 1, 1],
  ['isEmpty', 1, 1],
  ['contains', 2, 2],
  ['concat', 1, 3],
  ['upper', 1, 1],
  ['length', 1, 1],
  ['substr', 2, 3],
  ['sum', 1, 1],
  ['avg', 1, 1],
  ['count', 1, 1],
];

const exprArb = fc.letrec<{ expr: unknown }>((tie) => ({
  expr: fc.oneof(
    { depthSize: 'small', maxDepth: 5 },
    fc.constant(null),
    fc.boolean(),
    fc.double({ noNaN: true, noDefaultInfinity: true }),
    fc.string({ maxLength: 12 }),
    pathArb.map((p) => ({ path: p })),
    fc
      .constantFrom(...FUNCTIONS)
      .chain(([fn, min, max]) =>
        fc.array(tie('expr'), { minLength: min, maxLength: max }).map((args) => ({ fn, args })),
      ),
  ),
})).expr;

describe('property-based', () => {
  it('parseExpr never throws on arbitrary JSON input', () => {
    fc.assert(
      fc.property(jsonData, (input) => {
        const parsed = parseExpr(input);
        expect(Array.isArray(parsed.diagnostics)).toBe(true);
      }),
      { numRuns: 500 },
    );
  });
  it('evaluate never throws on well-formed expressions against arbitrary data', () => {
    fc.assert(
      fc.property(exprArb, jsonData, (expression, data) => {
        const parsed = parseExpr(expression);
        if (parsed.expr === undefined) return;
        const result = evaluate(parsed.expr, rootScope(data), { formatters });
        expect(Array.isArray(result.diagnostics)).toBe(true);
      }),
      { numRuns: 500 },
    );
    expect(Object.keys(Object.prototype)).toEqual([]);
  });
  it('arithmetic results are always finite numbers or undefined', () => {
    fc.assert(
      fc.property(fc.double(), fc.double(), (x, y) => {
        for (const fn of ['add', 'sub', 'mul', 'div', 'mod']) {
          const parsed = parseExpr(
            call(fn, Number.isFinite(x) ? x : 0, Number.isFinite(y) ? y : 0),
          );
          if (parsed.expr === undefined) continue;
          const { value } = evaluate(parsed.expr, rootScope(null));
          expect(value === undefined || (typeof value === 'number' && Number.isFinite(value))).toBe(
            true,
          );
        }
      }),
      { numRuns: 300 },
    );
  });
});
