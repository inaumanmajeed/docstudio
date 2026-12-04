import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isJsonValue } from '../json-test-helpers.fixture.js';
import type { JsonValue } from '../json.js';
import { DEFAULT_LIMITS, normalizeLimits, type Limits } from '../limits.js';
import { roundHalfAwayFromZero, roundHalfAwayFromZeroExact } from './equal.js';
import {
  createEvaluator,
  evaluateExpression,
  rootScope,
  type EvaluationResult,
  type Evaluator,
  type Formatter,
  type Scope,
} from './evaluate.js';
import { INVOICE } from './invoice.fixture.js';
import { parseExpression } from './parse.js';

const formatters = new Map<string, Formatter>([
  [
    'currency',
    (value, options) =>
      typeof value === 'number'
        ? `${typeof options[0] === 'string' ? options[0] : 'USD'} ${value.toFixed(2)}`
        : undefined,
  ],
  ['upper', (value) => (typeof value === 'string' ? value.toUpperCase() : undefined)],
]);

function run(
  expression: unknown,
  data: JsonValue = INVOICE,
  limits: Limits = DEFAULT_LIMITS,
): EvaluationResult {
  const parsed = parseExpression(expression, { limits });
  if (parsed.expression === undefined)
    throw new Error(`parse failed: ${JSON.stringify(parsed.diagnostics)}`);
  return evaluateExpression(parsed.expression, rootScope(data), { formatters, limits });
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
  it('reports non-finite results', () => {
    const result = run(call('mul', 1e308, 10));
    expect(result.value).toBeUndefined();
    expect(result.diagnostics[0]?.code).toBe('NON_FINITE');
  });
  it('validates round digits', () => {
    expect(run(call('round', 1.5, 11)).diagnostics[0]?.code).toBe('TYPE_ERROR');
    expect(run(call('round', 1.5, -1)).diagnostics[0]?.code).toBe('TYPE_ERROR');
    expect(run(call('round', 1.5, 0.5)).diagnostics[0]?.code).toBe('TYPE_ERROR');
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
    expect(run(call('contains', path('items'), path('items[0]'))).value).toBe(true);
    expect(run(call('in', path('items[1]'), path('items'))).value).toBe(true);
  });
});

describe('conditionals, fallbacks and missing values', () => {
  it('selects with if and coalesce', () => {
    expect(run(call('if', call('gt', 2, 1), 'yes', 'no')).value).toBe('yes');
    expect(run(call('coalesce', path('customer.phone'), path('customer.name'))).value).toBe(
      'John Doe',
    );
  });
  it('evaluates only the chosen branch', () => {
    expect(run(call('if', true, 1, call('div', 1, 0))).diagnostics).toEqual([]);
  });
  it('applies path fallbacks only when the value is missing', () => {
    expect(run({ path: 'customer.phone', fallback: 'n/a' }).value).toBe('n/a');
    expect(run({ path: 'customer.name', fallback: 'n/a' }).value).toBe('John Doe');
    expect(run({ path: 'invoice.notes', fallback: 'n/a' }).value).toBe('');
  });
  it('distinguishes missing, empty and present', () => {
    expect(run(call('exists', path('customer.phone'))).value).toBe(false);
    expect(run(call('isEmpty', path('invoice.notes'))).value).toBe(true);
    expect(run(call('isEmpty', path('allergies'))).value).toBe(true);
    expect(run(call('isEmpty', path('items'))).value).toBe(false);
    expect(run(call('isEmpty', path('customer'))).value).toBe(false);
  });
});

describe('text functions', () => {
  it('concatenates, trims, changes case and slices', () => {
    expect(run(call('concat', 'a', 1, true, null, path('customer.name'))).value).toBe(
      'a1trueJohn Doe',
    );
    expect(run(call('upper', 'abc')).value).toBe('ABC');
    expect(run(call('lower', 'ABC')).value).toBe('abc');
    expect(run(call('trim', '  x ')).value).toBe('x');
    expect(run(call('length', 'abcd')).value).toBe(4);
    expect(run(call('length', path('items'))).value).toBe(4);
    expect(run(call('substr', 'abcdef', 1, 3)).value).toBe('bcd');
    expect(run(call('substr', 'abcdef', 2)).value).toBe('cdef');
  });
  it('bounds concat by the string limit', () => {
    const limits = normalizeLimits({ maxStringLength: 10 }).limits;
    const result = run(call('concat', 'aaaaaa', 'bbbbbb'), INVOICE, limits);
    expect(result.value).toBeUndefined();
    expect(result.diagnostics[0]?.code).toBe('LIMIT_EXCEEDED');
  });
});

describe('aggregates', () => {
  const lineTotal = call('mul', path('quantity'), call('number', path('price')));
  const numbers: JsonValue = { values: [4, 8, 6] };
  it('counts, sums, averages and finds extremes over arrays', () => {
    expect(run(call('count', path('values')), numbers).value).toBe(3);
    expect(run(call('sum', path('values')), numbers).value).toBe(18);
    expect(run(call('avg', path('values')), numbers).value).toBe(6);
    expect(run(call('min', path('values')), numbers).value).toBe(4);
    expect(run(call('max', path('values')), numbers).value).toBe(8);
    expect(run(call('min', 5, 3, 9)).value).toBe(3);
    expect(run(call('max', 5, 3, 9)).value).toBe(9);
  });
  it('treats empty arrays as zero sum and undefined average', () => {
    expect(run(call('sum', path('allergies'))).value).toBe(0);
    expect(run(call('avg', path('allergies'))).value).toBeUndefined();
    expect(run(call('count', path('allergies'))).value).toBe(0);
    expect(run(call('min', path('allergies'))).value).toBeUndefined();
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
    expect(run({ fn: 'sum', args: [path('items')], of: path('$index') }).value).toBe(6);
    expect(run({ fn: 'max', args: [path('items')], of: path('quantity') }).value).toBe(4);
  });
  it('skips non-numeric items with a diagnostic', () => {
    const result = run(call('sum', path('values')), { values: [1, 'x', 2, null] });
    expect(result.value).toBe(3);
    expect(result.diagnostics.map((d) => d.code)).toEqual(['TYPE_ERROR']);
  });
  it('rejects non-array aggregate sources', () => {
    expect(run(call('sum', path('customer'))).diagnostics[0]?.code).toBe('TYPE_ERROR');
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
    const items =
      INVOICE !== null && typeof INVOICE === 'object' && !Array.isArray(INVOICE)
        ? INVOICE['items']
        : undefined;
    if (!Array.isArray(items)) throw new Error('fixture');
    const row = parseExpression(rowTotal).expression;
    const footer = parseExpression({ fn: 'sum', args: [path('$rows')], of: rowTotal }).expression;
    if (row === undefined || footer === undefined) throw new Error('parse failed');
    const scope: Scope = { root: INVOICE, current: items[0] ?? null, index: 0, rows: items };
    expect(evaluateExpression(row, scope).value).toBe(200);
    expect(evaluateExpression(footer, scope).value).toBeCloseTo(551, 0);
  });
  it('drives conditional visibility and conditional style', () => {
    expect(run(call('not', call('isEmpty', path('allergies')))).value).toBe(false);
    expect(run(call('if', call('gt', 601.09, 1000), 'red', 'black')).value).toBe('black');
    expect(run(call('exists', path('customer.address'))).value).toBe(true);
  });
});

describe('formatters', () => {
  it('reports an unknown formatter instead of throwing', () => {
    const result = run(call('format', 'constructor', 1));
    expect(result.value).toBeUndefined();
    expect(result.diagnostics[0]?.code).toBe('UNKNOWN_FORMATTER');
  });
  it('cannot reach inherited names through the registry', () => {
    for (const name of ['toString', 'hasOwnProperty', '__proto__', 'valueOf']) {
      expect(run(call('format', name, 1)).diagnostics[0]?.code).toBe('UNKNOWN_FORMATTER');
    }
  });
  it('turns a throwing formatter into a diagnostic', () => {
    const throwing = new Map<string, Formatter>([
      [
        'boom',
        () => {
          throw new Error('no');
        },
      ],
    ]);
    const parsed = parseExpression(call('format', 'boom', 1));
    if (parsed.expression === undefined) throw new Error('parse failed');
    const result = evaluateExpression(parsed.expression, rootScope(null), { formatters: throwing });
    expect(result.value).toBeUndefined();
    expect(result.diagnostics[0]?.code).toBe('FORMATTER_FAILURE');
  });
  it('passes evaluated options to the formatter and ignores missing values', () => {
    expect(run(call('format', 'currency', 5, 'EUR')).value).toBe('EUR 5.00');
    expect(run(call('format', 'currency', path('missing'))).value).toBeUndefined();
  });
});

describe('scopes', () => {
  const rows: JsonValue[] = [{ n: 1 }, { n: 2 }, { n: 3 }];
  it('resolves $index, $count, $rows, $parent chains and $props', () => {
    const exprs = {
      index: parseExpression(path('$index')).expression,
      count: parseExpression(path('$count')).expression,
      rows: parseExpression(path('$rows')).expression,
      parent: parseExpression(path('$parent.label')).expression,
      grand: parseExpression(path('$parent.$parent.label')).expression,
      props: parseExpression(path('$props.title')).expression,
      root: parseExpression(path('$root.label')).expression,
    };
    const rootData: JsonValue = { label: 'root' };
    const outer: Scope = {
      root: rootData,
      current: { label: 'outer' },
      index: 0,
      rows,
      props: { title: 'T' },
    };
    const inner: Scope = {
      root: rootData,
      current: rows[1] ?? null,
      parent: outer,
      index: 1,
      rows,
      props: { title: 'T' },
    };
    const value = (key: keyof typeof exprs, scope: Scope) => {
      const expression = exprs[key];
      if (expression === undefined) throw new Error('parse');
      return evaluateExpression(expression, scope).value;
    };
    expect(value('index', inner)).toBe(1);
    expect(value('count', inner)).toBe(3);
    expect(value('rows', inner)).toBe(rows);
    expect(value('parent', inner)).toBe('outer');
    expect(value('grand', inner)).toBeUndefined();
    expect(value('props', inner)).toBe('T');
    expect(value('root', inner)).toBe('root');
  });
});

describe('the current item', () => {
  const evaluate = (source: string, current: JsonValue, parent?: Scope): unknown => {
    const parsed = parseExpression(path(source));
    if (parsed.expression === undefined) throw new Error(JSON.stringify(parsed.diagnostics));
    const scope: Scope = {
      root: { label: 'root' },
      current,
      ...(parent === undefined ? {} : { parent }),
    };
    return evaluateExpression(parsed.expression, scope).value;
  };
  it('reads a primitive current value with $item', () => {
    expect(evaluate('$item', 'plain text')).toBe('plain text');
    expect(evaluate('$item', 42)).toBe(42);
    expect(evaluate('$item', true)).toBe(true);
  });
  it('reads a member of an object item with $item.name', () => {
    expect(evaluate('$item.name', { name: 'x' })).toBe('x');
    expect(evaluate('$item.items[1]', { items: ['a', 'b'] })).toBe('b');
  });
  it('reaches the item of an enclosing scope with $parent.$item and $parent', () => {
    const outer: Scope = { root: { label: 'root' }, current: 'outer item' };
    expect(evaluate('$parent', 'inner', outer)).toBe('outer item');
    expect(evaluate('$parent.$item', 'inner', outer)).toBe('outer item');
  });
  it('rejects prototype segments after $item', () => {
    const parsed = parseExpression(path('$item.__proto__'));
    expect(parsed.expression).toBeUndefined();
    expect(parsed.diagnostics[0]?.code).toBe('UNSAFE_PATH');
  });
});

describe('repeater aliases', () => {
  const parse = (source: string) => {
    const parsed = parseExpression(path(source));
    if (parsed.expression === undefined) throw new Error(JSON.stringify(parsed.diagnostics));
    return parsed.expression;
  };
  const outer: Scope = {
    root: { label: 'root' },
    current: { id: 'o1', lines: [] },
    alias: 'order',
  };
  const inner: Scope = {
    root: { label: 'root' },
    current: { sku: 'S1' },
    parent: outer,
    alias: 'line',
  };
  const plain: Scope = { root: { label: 'root' }, current: 'x', parent: inner };
  it('reads the current item of the repeater that declared the alias', () => {
    expect(evaluateExpression(parse('$as.line.sku'), inner).value).toBe('S1');
    expect(evaluateExpression(parse('$as.line'), inner).value).toEqual({ sku: 'S1' });
    expect(evaluateExpression(parse('$as.order.id'), inner).value).toBe('o1');
  });
  it('reads an alias from a deeper scope that declares none', () => {
    expect(evaluateExpression(parse('$as.line.sku'), plain).value).toBe('S1');
    expect(evaluateExpression(parse('$as.order.id'), plain).value).toBe('o1');
  });
  it('lets an inner alias with the same name shadow the outer one', () => {
    const shadow: Scope = { root: null, current: { id: 'inner' }, parent: outer, alias: 'order' };
    expect(evaluateExpression(parse('$as.order.id'), shadow).value).toBe('inner');
  });
  it('is undefined when no scope declares the alias and honors the fallback', () => {
    expect(evaluateExpression(parse('$as.none.x'), inner).value).toBeUndefined();
    const withFallback = parseExpression({ path: '$as.none.x', fallback: 'fb' }).expression;
    if (withFallback === undefined) throw new Error('parse');
    expect(evaluateExpression(withFallback, inner).value).toBe('fb');
  });
  it('rejects prototype segments in an alias path', () => {
    for (const source of ['$as.__proto__', '$as.line.constructor', '$as.line.prototype']) {
      expect(parseExpression(path(source)).diagnostics[0]?.code, source).toBe('UNSAFE_PATH');
    }
  });
  it('does not climb out through lookups of inherited names', () => {
    expect(evaluateExpression(parse('$as.toString'), inner).value).toBeUndefined();
  });
});

function inherited(): unknown {
  const value: unknown = Object.create({ fn: 'add' });
  return value;
}

describe('parsing', () => {
  it('reports JSON Pointer paths relative to a base path', () => {
    const result = parseExpression(
      { fn: 'add', args: [1, { fn: 'nope', args: [] }] },
      { basePath: '/body/0/content/1' },
    );
    expect(result.expression).toBeUndefined();
    expect(result.diagnostics).toEqual([
      {
        code: 'UNKNOWN_FUNCTION',
        severity: 'error',
        message: 'unknown function nope',
        path: '/body/0/content/1/args/1/fn',
      },
    ]);
  });
  it('rejects unknown functions, including host-object names', () => {
    for (const name of ['eval', 'Function', 'constructor', '__proto__', 'toString', 'require']) {
      const parsed = parseExpression({ fn: name, args: [1] });
      expect(parsed.expression).toBeUndefined();
      expect(parsed.diagnostics[0]?.code).toBe('UNKNOWN_FUNCTION');
    }
  });
  it('rejects unexpected keys and wrong shapes', () => {
    expect(parseExpression({ fn: 'add', args: [1, 2], extra: true }).expression).toBeUndefined();
    expect(parseExpression({ path: 'a', fn: 'add' }).expression).toBeUndefined();
    expect(parseExpression({ nothing: true }).expression).toBeUndefined();
    expect(parseExpression([1, 2]).expression).toBeUndefined();
    expect(parseExpression({ fn: 'add', args: 'no' }).expression).toBeUndefined();
    expect(parseExpression({ fn: 'add', args: [1] }).diagnostics[0]?.code).toBe('ARITY');
    expect(parseExpression(Number.NaN).expression).toBeUndefined();
    expect(parseExpression(undefined).expression).toBeUndefined();
    expect(parseExpression(() => 1).expression).toBeUndefined();
  });
  it('validates paths statically', () => {
    for (const p of [
      '',
      '.a',
      'a..b',
      'a[',
      'a[x]',
      'a[1',
      '[]',
      '$unknown',
      '$index.x',
      '$item.',
      '$itemx',
      '$as',
      '$as.',
      '$as.1x',
      '$as.a[0]',
      '$as.a..b',
      '$parent.$as.a',
      '$parent.',
      'a.',
    ]) {
      const parsed = parseExpression({ path: p });
      expect(parsed.expression, p).toBeUndefined();
      expect(parsed.diagnostics[0]?.code, p).toBe('INVALID_PATH');
    }
    for (const p of [
      '__proto__.polluted',
      'constructor.name',
      'customer.__proto__',
      'items[0].constructor',
      'a.prototype',
      '$root.__proto__',
    ]) {
      const parsed = parseExpression({ path: p });
      expect(parsed.expression, p).toBeUndefined();
      expect(parsed.diagnostics[0]?.code, p).toBe('UNSAFE_PATH');
    }
    expect(parseExpression({ path: 'a'.repeat(257) }).expression).toBeUndefined();
    expect(
      parseExpression({ path: Array.from({ length: 33 }, () => 'a').join('.') }).expression,
    ).toBeUndefined();
    for (const p of [
      'a',
      'a.b',
      'items[0].name',
      'a[0][1]',
      '$root.a',
      '$parent.$parent.a',
      '$props',
      '$count',
      'a.0.b',
    ]) {
      expect(parseExpression({ path: p }).expression, p).toBeDefined();
    }
  });
  it('never reads inherited properties at evaluation', () => {
    for (const p of ['customer.toString', 'customer.hasOwnProperty', 'items.length']) {
      expect(run(path(p)).value).toBeUndefined();
    }
    expect(Object.keys(Object.prototype)).toEqual([]);
  });
  it('treats code-looking strings as inert literals', () => {
    const text = 'process.exit(1); (() => globalThis.hacked = 1)()';
    expect(run(text).value).toBe(text);
    expect(run(call('concat', text, '!')).value).toBe(`${text}!`);
    expect(Reflect.has(globalThis, 'hacked')).toBe(false);
  });
  it('bounds nesting depth, node count and literal size', () => {
    let deep: unknown = 1;
    for (let i = 0; i < 100; i += 1) deep = call('add', deep, 1);
    expect(parseExpression(deep).diagnostics[0]?.code).toBe('LIMIT_EXCEEDED');
    const wide = call(
      'add',
      ...Array.from({ length: 64 }, () => call('add', ...Array.from({ length: 64 }, () => 1))),
    );
    expect(parseExpression(wide).diagnostics[0]?.code).toBe('LIMIT_EXCEEDED');
    expect(
      parseExpression('x'.repeat(DEFAULT_LIMITS.maxStringLength + 1)).diagnostics[0]?.code,
    ).toBe('LIMIT_EXCEEDED');
  });
  it('reads hostile objects safely', () => {
    const getter = {
      get fn(): string {
        throw new Error('no');
      },
    };
    const revoked = Proxy.revocable({}, {});
    revoked.revoke();
    for (const input of [getter, revoked.proxy, inherited(), new Map(), new Date(0)]) {
      const parsed = parseExpression(input);
      expect(parsed.expression).toBeUndefined();
      expect(parsed.diagnostics.length).toBe(1);
    }
  });
  it('counts nodes', () => {
    expect(parseExpression(call('add', 1, path('a'))).expression?.nodeCount).toBe(3);
  });
});

describe('limits during evaluation', () => {
  it('bounds array length for aggregates', () => {
    const big: JsonValue = { values: new Array<number>(DEFAULT_LIMITS.maxArrayLength + 1).fill(1) };
    expect(run(call('sum', path('values')), big).diagnostics[0]?.code).toBe('LIMIT_EXCEEDED');
  });
  it('returns undefined for the whole result when the step limit aborts', () => {
    const limits = normalizeLimits({ maxEvaluationSteps: 100 }).limits;
    const data: JsonValue = { values: new Array<number>(1000).fill(1) };
    const result = run(
      { fn: 'sum', args: [path('values')], of: call('add', path('$index'), 1) },
      data,
      limits,
    );
    expect(result.value).toBeUndefined();
    expect(
      result.diagnostics.some((d) => d.code === 'LIMIT_EXCEEDED' && d.severity === 'error'),
    ).toBe(true);
  });
  it('caps diagnostics produced by large inputs', () => {
    const limits = normalizeLimits({ maxDiagnostics: 5 }).limits;
    const data: JsonValue = { values: new Array<string>(1000).fill('x') };
    const result = run(call('sum', path('values')), data, limits);
    expect(result.diagnostics.length).toBeLessThanOrEqual(6);
    expect(result.diagnostics.at(-1)?.code).toBe('DIAGNOSTICS_TRUNCATED');
  });
});

describe('rounding fast path', () => {
  it('matches the exact decimal method for random values and digits', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1e11, max: 1e11, noNaN: true }),
        fc.integer({ min: 0, max: 10 }),
        (value, digits) => {
          expect(
            Object.is(
              roundHalfAwayFromZero(value, digits),
              roundHalfAwayFromZeroExact(value, digits),
            ),
          ).toBe(true);
        },
      ),
      { numRuns: 20_000 },
    );
  });
  it('matches the exact method on values at and near a half boundary', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1_000_000, max: 1_000_000 }),
        fc.integer({ min: 0, max: 6 }),
        fc.integer({ min: -3, max: 3 }),
        (n, digits, nudge) => {
          const value = (n + 0.5) / 10 ** digits + nudge * Number.EPSILON * Math.abs(n);
          expect(
            Object.is(
              roundHalfAwayFromZero(value, digits),
              roundHalfAwayFromZeroExact(value, digits),
            ),
          ).toBe(true);
        },
      ),
      { numRuns: 20_000 },
    );
  });
  it('is correct for numbers that JavaScript writes in exponent notation', () => {
    expect(roundHalfAwayFromZeroExact(5.00001e-11, 10)).toBe(1e-10);
    expect(roundHalfAwayFromZero(5.00001e-11, 10)).toBe(1e-10);
    expect(roundHalfAwayFromZeroExact(1e21, 2)).toBe(1e21);
    expect(roundHalfAwayFromZero(1e21, 2)).toBe(1e21);
    expect(roundHalfAwayFromZeroExact(-1.5e-7, 7)).toBe(-2e-7);
    expect(roundHalfAwayFromZeroExact(1.2345e25, 3)).toBe(1.2345e25);
    expect(roundHalfAwayFromZeroExact(4.9e-324, 10)).toBe(0);
    expect(run(call('round', 1e21, 2)).value).toBe(1e21);
    expect(run(call('round', 5.00001e-11, 10)).value).toBe(1e-10);
  });
  it('rounds to the nearest representable multiple for any magnitude', () => {
    fc.assert(
      fc.property(
        fc.double({ noNaN: true, noDefaultInfinity: true }),
        fc.integer({ min: 0, max: 10 }),
        (value, digits) => {
          const rounded = roundHalfAwayFromZeroExact(value, digits);
          expect(Number.isFinite(rounded)).toBe(true);
          const unit = 10 ** -digits;
          expect(Math.abs(rounded - value)).toBeLessThanOrEqual(
            unit / 2 + Math.abs(value) * 4.5e-16 + Number.MIN_VALUE,
          );
        },
      ),
      { numRuns: 5000 },
    );
  });
  it('handles the classic decimal cases', () => {
    for (const [value, digits, expected] of [
      [1.005, 2, 1.01],
      [2.5, 0, 3],
      [-2.5, 0, -3],
      [0.285, 2, 0.29],
      [1.255, 2, 1.26],
      [300.999, 2, 301],
      [-0.0001, 2, 0],
    ] as const) {
      expect(roundHalfAwayFromZero(value, digits)).toBe(expected);
    }
  });
});

describe('purity, determinism and reuse', () => {
  it('does not mutate deeply frozen input', () => {
    const frozen = (value: JsonValue): JsonValue => {
      if (typeof value === 'object' && value !== null) {
        for (const member of Object.values(value)) frozen(member);
        Object.freeze(value);
      }
      return value;
    };
    const data = frozen(structuredClone(INVOICE));
    const before = JSON.stringify(data);
    run({ fn: 'sum', args: [path('items')], of: call('mul', path('quantity'), 2) }, data);
    run(call('concat', path('items'), path('customer')), data);
    expect(JSON.stringify(data)).toBe(before);
  });
  it('gives identical results on every evaluation', () => {
    const expression = parseExpression({
      fn: 'sum',
      args: [path('items')],
      of: call('mul', path('quantity'), call('number', path('price'))),
    }).expression;
    if (expression === undefined) throw new Error('parse');
    const results = new Set<string>();
    for (let i = 0; i < 100; i += 1)
      results.add(JSON.stringify(evaluateExpression(expression, rootScope(INVOICE))));
    expect(results.size).toBe(1);
  });
  it('reuses one evaluator across rows without leaking diagnostics or steps', () => {
    const parsed = parseExpression(call('div', path('a'), path('b'))).expression;
    if (parsed === undefined) throw new Error('parse');
    const evaluator = createEvaluator({
      limits: normalizeLimits({ maxEvaluationSteps: 10 }).limits,
    });
    const first = evaluator.evaluate(parsed, rootScope({ a: 1, b: 0 }));
    const second = evaluator.evaluate(parsed, rootScope({ a: 6, b: 3 }));
    const third = evaluator.evaluate(parsed, rootScope({ a: 1, b: 0 }));
    expect(first.diagnostics.map((d) => d.code)).toEqual(['DIVISION_BY_ZERO']);
    expect(second).toEqual({ value: 2, diagnostics: [] });
    expect(third.diagnostics.map((d) => d.code)).toEqual(['DIVISION_BY_ZERO']);
    for (let i = 0; i < 1000; i += 1)
      expect(evaluator.evaluate(parsed, rootScope({ a: 4, b: 2 })).value).toBe(2);
  });
  it('survives a formatter that re-enters the evaluator', () => {
    const inner = parseExpression(call('add', 1, 2)).expression;
    const outer = parseExpression(
      call('add', 10, call('number', call('format', 'again', 1))),
    ).expression;
    if (inner === undefined || outer === undefined) throw new Error('parse');
    const holder: { evaluator: Evaluator | undefined } = { evaluator: undefined };
    const reentrant = new Map<string, Formatter>([
      [
        'again',
        () => {
          const value = holder.evaluator?.evaluate(inner, rootScope(null)).value;
          return typeof value === 'number' ? String(value) : '';
        },
      ],
    ]);
    holder.evaluator = createEvaluator({ formatters: reentrant });
    expect(holder.evaluator.evaluate(outer, rootScope(null)).value).toBe(13);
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
  '$count',
  '$props.a',
  '__proto__.a',
  'constructor',
  'a[99999]',
  '$bad',
  'a..b',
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
  ['ne', 2, 2],
  ['gt', 2, 2],
  ['lte', 2, 2],
  ['and', 1, 3],
  ['or', 1, 3],
  ['not', 1, 1],
  ['if', 3, 3],
  ['coalesce', 1, 3],
  ['exists', 1, 1],
  ['isEmpty', 1, 1],
  ['contains', 2, 2],
  ['in', 2, 2],
  ['concat', 1, 3],
  ['upper', 1, 1],
  ['length', 1, 1],
  ['substr', 2, 3],
  ['sum', 1, 1],
  ['avg', 1, 1],
  ['count', 1, 1],
  ['format', 2, 3],
];

const exprArb = fc.letrec<{ expr: unknown }>((tie) => ({
  expr: fc.oneof(
    { depthSize: 'small', maxDepth: 5 },
    fc.constant(null),
    fc.boolean(),
    fc.double({ noNaN: true, noDefaultInfinity: true }),
    fc.string({ maxLength: 12 }),
    pathArb.map((p) => ({ path: p })),
    fc.tuple(pathArb, tie('expr')).map(([p, fallback]) => ({ path: p, fallback })),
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

describe('property-based', () => {
  it('parseExpression never throws on arbitrary input', () => {
    fc.assert(
      fc.property(
        fc.anything({
          withBigInt: true,
          withDate: true,
          withMap: true,
          withNullPrototype: true,
          withObjectString: true,
        }),
        (input) => {
          const parsed = parseExpression(input);
          expect(Array.isArray(parsed.diagnostics)).toBe(true);
          expect(parsed.expression === undefined).toBe(parsed.diagnostics.length > 0);
        },
      ),
      { numRuns: 500 },
    );
  });
  it('evaluation never throws on well-formed expressions against arbitrary data', () => {
    const evaluator = createEvaluator({ formatters });
    fc.assert(
      fc.property(exprArb, jsonData, (expression, data) => {
        const parsed = parseExpression(expression);
        if (parsed.expression === undefined) return;
        const result = evaluator.evaluate(parsed.expression, rootScope(data));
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
          const parsed = parseExpression(
            call(fn, Number.isFinite(x) ? x : 0, Number.isFinite(y) ? y : 0),
          );
          if (parsed.expression === undefined) continue;
          const { value } = evaluateExpression(parsed.expression, rootScope(null));
          expect(value === undefined || (typeof value === 'number' && Number.isFinite(value))).toBe(
            true,
          );
        }
      }),
      { numRuns: 300 },
    );
  });
  it('rounding is idempotent and within half a unit', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1e9, max: 1e9, noNaN: true }),
        fc.integer({ min: 0, max: 6 }),
        (x, digits) => {
          const once = run(call('round', x, digits)).value;
          if (typeof once !== 'number') return;
          expect(run(call('round', once, digits)).value).toBe(once);
          expect(Math.abs(once - x)).toBeLessThanOrEqual(
            0.5 / 10 ** digits + Math.abs(x) * 4.5e-16 + 1e-9,
          );
        },
      ),
      { numRuns: 300 },
    );
  });
  it('equality is symmetric and order-insensitive for object keys', () => {
    fc.assert(
      fc.property(jsonData, (data) => {
        const reversed = isJsonValue(JSON.parse(JSON.stringify(data))) ? reverseKeys(data) : data;
        const result = run(call('eq', path('a'), path('b')), { a: data, b: reversed });
        expect(result.value).toBe(true);
        expect(run(call('ne', path('a'), path('b')), { a: data, b: reversed }).value).toBe(false);
      }),
      { numRuns: 200 },
    );
  });
});

function reverseKeys(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return value.map(reverseKeys);
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .reverse()
        .map(([k, v]) => [k, reverseKeys(v)]),
    );
  }
  return value;
}
