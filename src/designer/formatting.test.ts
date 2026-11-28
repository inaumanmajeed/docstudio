import { describe, expect, it } from 'vitest';
import {
  createFormatterRegistry,
  evaluateExpression,
  parseExpression,
  rootScope,
  type Expr,
} from '../core/index.js';
import { BUILTIN_FORMATTER_DESCRIPTORS, describeFormatter } from './descriptors.js';
import {
  applyFormat,
  changeFormatter,
  type FormatCall,
  parseFormatCall,
  removeFormat,
  setFormatOption,
  validateOption,
} from './formatting.js';

function descriptor(name: string): NonNullable<ReturnType<typeof describeFormatter>> {
  const found = describeFormatter(name);
  if (found === undefined) throw new Error(`no descriptor ${name}`);
  return found;
}

function call(value: Expr): FormatCall {
  const parsed = parseFormatCall(value);
  if (parsed === undefined) throw new Error('not a format call');
  return parsed;
}

describe('format calls', () => {
  it('wraps a value with required defaults only', () => {
    expect(applyFormat({ path: 'total' }, descriptor('number'))).toEqual({
      ok: true,
      value: { fn: 'format', args: ['number', { path: 'total' }] },
    });
    expect(applyFormat({ path: 'total' }, descriptor('currency'))).toEqual({
      ok: true,
      value: { fn: 'format', args: ['currency', { path: 'total' }, 'USD'] },
    });
  });

  it('parses a format call and rejects other expressions', () => {
    expect(parseFormatCall({ fn: 'format', args: ['date', { path: 'd' }, 'long'] })).toEqual({
      name: 'date',
      value: { path: 'd' },
      options: ['long'],
    });
    expect(parseFormatCall({ fn: 'upper', args: ['x'] })).toBeUndefined();
    expect(parseFormatCall('text')).toBeUndefined();
    expect(parseFormatCall({ fn: 'format', args: [{ path: 'n' }, 1] })).toBeUndefined();
  });

  it('sets options in positional order and fills gaps with defaults', () => {
    const date = descriptor('date');
    const start = call({ fn: 'format', args: ['date', { path: 'd' }] });
    const zone = setFormatOption(start, date, 'timeZone', 'Asia/Karachi');
    expect(zone).toEqual({
      ok: true,
      value: { fn: 'format', args: ['date', { path: 'd' }, 'medium', 'Asia/Karachi'] },
    });
    const style = setFormatOption(start, date, 'style', 'long');
    expect(style).toEqual({
      ok: true,
      value: { fn: 'format', args: ['date', { path: 'd' }, 'long'] },
    });
  });

  it('refuses invalid options with a message', () => {
    const currency = descriptor('currency');
    const start = call({ fn: 'format', args: ['currency', 1, 'USD'] });
    expect(setFormatOption(start, currency, 'code', 'usd')).toMatchObject({ ok: false });
    expect(setFormatOption(start, currency, 'decimals', 21)).toMatchObject({ ok: false });
    expect(setFormatOption(start, currency, 'decimals', 1.5)).toMatchObject({ ok: false });
    expect(setFormatOption(start, currency, 'code', undefined)).toMatchObject({ ok: false });
    expect(setFormatOption(start, currency, 'nope', 1)).toMatchObject({ ok: false });
    expect(setFormatOption(start, currency, 'decimals', 2)).toEqual({
      ok: true,
      value: { fn: 'format', args: ['currency', 1, 'USD', 2] },
    });
    const style = descriptor('date').options[0];
    if (style === undefined) throw new Error('no option');
    expect(validateOption(style, 'weird')).toContain('must be one of');
  });

  it('changes the formatter keeping the value and removes the format', () => {
    const start = call({ fn: 'format', args: ['number', { path: 'p' }, 2] });
    expect(changeFormatter(start, descriptor('percent'))).toEqual({
      ok: true,
      value: { fn: 'format', args: ['percent', { path: 'p' }] },
    });
    expect(removeFormat(start)).toEqual({ path: 'p' });
  });

  it('produces calls the real formatters accept for every built-in descriptor', () => {
    const registry = createFormatterRegistry({ locale: 'en' });
    const values: Record<string, Expr> = {
      date: '2024-03-05',
      number: 1234.5,
      currency: 1234.5,
      percent: 0.256,
      boolean: true,
    };
    for (const entry of BUILTIN_FORMATTER_DESCRIPTORS) {
      const result = applyFormat(values[entry.name] ?? null, entry);
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      const parsed = parseExpression(result.value);
      if (parsed.expression === undefined) throw new Error('invalid');
      const shown = evaluateExpression(parsed.expression, rootScope({}), {
        formatters: registry,
      }).value;
      expect(typeof shown, entry.name).toBe('string');
    }
  });
});
