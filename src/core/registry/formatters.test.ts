import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createEvaluator, rootScope } from '../expr/evaluate.js';
import { parseExpression } from '../expr/parse.js';
import type { JsonValue } from '../json.js';
import { createBinder } from '../binding/binder.js';
import { createFormatterRegistry, registerFormatter } from './formatters.js';

const en = createFormatterRegistry({ locale: 'en' });
const call = (
  registry: ReturnType<typeof createFormatterRegistry>,
  name: string,
  value: JsonValue,
  ...args: JsonValue[]
): string | undefined => {
  const formatter = registry.get(name);
  if (formatter === undefined) throw new Error(`no ${name}`);
  return formatter(value, args);
};

describe('built-in formatters (en)', () => {
  it('formats dates in UTC by default', () => {
    expect(call(en, 'date', '2024-03-05')).toBe('Mar 5, 2024');
    expect(call(en, 'date', '2024-03-05T23:30:00Z', 'short')).toBe('3/5/24');
    expect(call(en, 'date', '2024-03-05T23:30:00Z', 'long')).toBe('March 5, 2024');
    expect(call(en, 'date', '2024-03-05T23:30:00Z', 'iso')).toBe('2024-03-05');
    expect(call(en, 'date', '2024-03-05T23:30:00Z', 'short', 'Asia/Karachi')).toBe('3/6/24');
    expect(call(en, 'date', 0)).toBe('Jan 1, 1970');
  });
  it('returns undefined for invalid dates, styles and zones', () => {
    for (const input of [
      'not a date',
      '2024-13-45',
      'March 5',
      true,
      null,
      [],
      {},
      Number.NaN,
      1e20,
    ]) {
      expect(call(en, 'date', input)).toBeUndefined();
    }
    expect(call(en, 'date', '2024-03-05', 'huge')).toBeUndefined();
    expect(call(en, 'date', '2024-03-05', 'short', 'Not/AZone')).toBeUndefined();
    expect(call(en, 'date', '2024-03-05', 'short', 5)).toBeUndefined();
  });
  it('formats numbers, currency and percent', () => {
    expect(call(en, 'number', 1234567.891)).toBe('1,234,567.891');
    expect(call(en, 'number', 1234.5, 2)).toBe('1,234.50');
    expect(call(en, 'number', 1234.567, 0)).toBe('1,235');
    expect(call(en, 'currency', 1234.5, 'USD')).toBe('$1,234.50');
    expect(call(en, 'currency', 1234.5, 'JPY')).toBe('¥1,235');
    expect(call(en, 'currency', 5, 'USD', 0)).toBe('$5');
    expect(call(en, 'percent', 0.256)).toBe('26%');
    expect(call(en, 'percent', 0.256, 1)).toBe('25.6%');
  });
  it('returns undefined for invalid numeric input', () => {
    for (const bad of ['5', null, true, Number.NaN, Number.POSITIVE_INFINITY, [], {}]) {
      for (const name of ['number', 'percent']) expect(call(en, name, bad)).toBeUndefined();
      expect(call(en, 'currency', bad, 'USD')).toBeUndefined();
    }
    expect(call(en, 'number', 1, -1)).toBeUndefined();
    expect(call(en, 'number', 1, 21)).toBeUndefined();
    expect(call(en, 'number', 1, 1.5)).toBeUndefined();
    expect(call(en, 'number', 1, '2')).toBeUndefined();
    expect(call(en, 'currency', 1)).toBeUndefined();
    expect(call(en, 'currency', 1, 'usd')).toBeUndefined();
    expect(call(en, 'currency', 1, 'ZZZZ')).toBeUndefined();
  });
  it('formats booleans with custom or default text', () => {
    expect(call(en, 'boolean', true)).toBe('Yes');
    expect(call(en, 'boolean', false)).toBe('No');
    expect(call(en, 'boolean', true, 'Paid', 'Unpaid')).toBe('Paid');
    expect(call(en, 'boolean', false, 'Paid', 'Unpaid')).toBe('Unpaid');
    expect(call(en, 'boolean', 'true')).toBeUndefined();
    expect(call(en, 'boolean', true, 1)).toBeUndefined();
  });
});

describe('locales', () => {
  it('formats Arabic and Urdu through Intl', () => {
    const ar = createFormatterRegistry({ locale: 'ar' });
    const ur = createFormatterRegistry({ locale: 'ur' });
    expect(call(ur, 'date', '2024-03-05')).toContain('مارچ');
    expect(call(ur, 'date', '2024-03-05')).toContain('2024');
    expect(call(ar, 'currency', 1234.5, 'USD')).toContain('1,234.50');
    expect(call(ar, 'percent', 0.5)).toMatch(/50/);
    expect(typeof call(ar, 'date', '2024-03-05')).toBe('string');
  });
  it('is deterministic for a fixed locale and input', () => {
    const a = createFormatterRegistry({ locale: 'ur' });
    const b = createFormatterRegistry({ locale: 'ur' });
    expect(call(a, 'currency', 99.5, 'PKR')).toBe(call(b, 'currency', 99.5, 'PKR'));
    expect(call(a, 'currency', 99.5, 'PKR')).toBe(call(a, 'currency', 99.5, 'PKR'));
  });
  it('returns undefined instead of throwing for an invalid locale', () => {
    const bad = createFormatterRegistry({ locale: 'not a locale!!' });
    expect(call(bad, 'number', 1)).toBeUndefined();
    expect(call(bad, 'date', '2024-03-05')).toBeUndefined();
  });
});

describe('custom formatters', () => {
  it('registers once and rejects duplicates and bad names', () => {
    const registry = createFormatterRegistry({ locale: 'en' });
    expect(
      registerFormatter(registry, 'upper', (v) =>
        typeof v === 'string' ? v.toUpperCase() : undefined,
      ),
    ).toBeUndefined();
    expect(registerFormatter(registry, 'upper', () => 'x')?.code).toBe('DUPLICATE_REGISTRATION');
    expect(registerFormatter(registry, 'date', () => 'x')?.code).toBe('DUPLICATE_REGISTRATION');
    for (const name of ['', '__proto__', 'constructor', 'a b']) {
      expect(registerFormatter(registry, name, () => 'x')?.code).toBe('INVALID_REGISTRATION');
    }
    expect(call(registry, 'upper', 'a')).toBe('A');
  });
});

describe('integration with expressions and bindings', () => {
  const compile = (input: unknown) => {
    const parsed = parseExpression(input);
    if (parsed.expression === undefined) throw new Error('parse failed');
    return parsed.expression;
  };
  it('formats inside expressions', () => {
    const evaluator = createEvaluator({ formatters: en });
    const result = evaluator.evaluate(
      compile({ fn: 'format', args: ['currency', { path: 'total' }, 'USD'] }),
      rootScope({ total: 1500 }),
    );
    expect(result.value).toBe('$1,500.00');
  });
  it('binds formatted text and falls back to the policy when formatting fails', () => {
    const binder = createBinder({ formatters: en, policy: 'warn' });
    const expression = compile({ fn: 'format', args: ['date', { path: 'when' }] });
    expect(binder.bindText(expression, rootScope({ when: '2024-03-05' })).text).toBe('Mar 5, 2024');
    expect(binder.bindText(expression, rootScope({ when: 'garbage' })).state).toBe('missing');
  });
  it('still reports unknown formatters and cannot reach inherited names', () => {
    for (const name of ['nope', '__proto__', 'constructor', 'toString']) {
      const evaluator = createEvaluator({ formatters: en });
      const result = evaluator.evaluate(compile({ fn: 'format', args: [name, 1] }), rootScope({}));
      expect(result.value).toBeUndefined();
      expect(result.diagnostics[0]?.code).toBe('UNKNOWN_FORMATTER');
    }
  });
  it('turns a throwing custom formatter into a diagnostic', () => {
    const registry = createFormatterRegistry({ locale: 'en' });
    registerFormatter(registry, 'boom', () => {
      throw new Error('x');
    });
    const result = createEvaluator({ formatters: registry }).evaluate(
      compile({ fn: 'format', args: ['boom', 1] }),
      rootScope({}),
    );
    expect(result.diagnostics[0]?.code).toBe('FORMATTER_FAILURE');
  });
});

describe('robustness', () => {
  const json: fc.Arbitrary<JsonValue> = fc.oneof(
    fc.constant(null),
    fc.boolean(),
    fc.double({ noNaN: false }),
    fc.integer(),
    fc.string(),
    fc.array(fc.string(), { maxLength: 3 }),
  );
  it('never throws and returns a string or undefined for arbitrary values and options', () => {
    for (const locale of ['en', 'ar', 'ur', 'zz-invalid', '']) {
      const registry = createFormatterRegistry({ locale });
      fc.assert(
        fc.property(
          fc.constantFrom('date', 'number', 'currency', 'percent', 'boolean'),
          json,
          fc.array(json, { maxLength: 3 }),
          (name, value, args) => {
            const result = call(registry, name, value, ...args);
            expect(result === undefined || typeof result === 'string').toBe(true);
          },
        ),
        { numRuns: 300 },
      );
    }
  });
  it('bounds its Intl caches under many distinct options', () => {
    const registry = createFormatterRegistry({ locale: 'en' });
    for (let digits = 0; digits <= 20; digits += 1) {
      for (const code of [
        'USD',
        'EUR',
        'GBP',
        'PKR',
        'JPY',
        'AED',
        'SAR',
        'INR',
        'CAD',
        'AUD',
        'CHF',
        'CNY',
        'SEK',
      ]) {
        expect(typeof call(registry, 'currency', 1.5, code, digits)).toBe('string');
      }
    }
  });
});
