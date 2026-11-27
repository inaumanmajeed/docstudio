import { createDiagnostic, type Diagnostic } from '../diagnostics.js';
import type { Formatter } from '../expr/evaluate.js';
import type { JsonValue } from '../json.js';
import { isValidRegistryName } from './names.js';

export type FormatterMap = Map<string, Formatter>;

export interface FormatterOptions {
  readonly locale: string;
}

const MAX_CACHED = 256;
const ISO_DATE =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;
type DateStyle = 'short' | 'medium' | 'long' | 'full';

function isDateStyle(value: JsonValue): value is DateStyle {
  return value === 'short' || value === 'medium' || value === 'long' || value === 'full';
}
const CURRENCY_CODE = /^[A-Z]{3}$/;

function toDate(value: JsonValue): Date | undefined {
  let time: number;
  if (typeof value === 'number') time = value;
  else if (typeof value === 'string' && ISO_DATE.test(value)) time = Date.parse(value);
  else return undefined;
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function digitsOption(option: JsonValue | undefined, fallback: number): number | undefined {
  if (option === undefined) return fallback;
  return typeof option === 'number' && Number.isInteger(option) && option >= 0 && option <= 20
    ? option
    : undefined;
}

function finite(value: JsonValue): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function createFormatterRegistry(options: FormatterOptions): FormatterMap {
  const locale = options.locale;
  const numberCache = new Map<string, Intl.NumberFormat>();
  const dateCache = new Map<string, Intl.DateTimeFormat>();

  const numberFormat = (key: string, make: () => Intl.NumberFormat): Intl.NumberFormat => {
    let cached = numberCache.get(key);
    if (cached === undefined) {
      if (numberCache.size >= MAX_CACHED) numberCache.clear();
      cached = make();
      numberCache.set(key, cached);
    }
    return cached;
  };
  const dateFormat = (key: string, make: () => Intl.DateTimeFormat): Intl.DateTimeFormat => {
    let cached = dateCache.get(key);
    if (cached === undefined) {
      if (dateCache.size >= MAX_CACHED) dateCache.clear();
      cached = make();
      dateCache.set(key, cached);
    }
    return cached;
  };

  const safely = (run: () => string | undefined): string | undefined => {
    try {
      return run();
    } catch (error) {
      if (error instanceof RangeError) return undefined;
      throw error;
    }
  };

  const date: Formatter = (value, args) => {
    const parsed = toDate(value);
    if (parsed === undefined) return undefined;
    const style = args[0] === undefined ? 'medium' : args[0];
    if (style === 'iso') return parsed.toISOString().slice(0, 10);
    if (!isDateStyle(style)) return undefined;
    const zone = args[1] === undefined ? 'UTC' : args[1];
    if (typeof zone !== 'string') return undefined;
    return safely(() =>
      dateFormat(
        `${style}|${zone}`,
        () =>
          new Intl.DateTimeFormat(locale, {
            dateStyle: style,
            timeZone: zone,
          }),
      ).format(parsed),
    );
  };

  const number: Formatter = (value, args) => {
    const amount = finite(value);
    const digits = digitsOption(args[0], -1);
    if (amount === undefined || digits === undefined) return undefined;
    return safely(() =>
      numberFormat(`n|${String(digits)}`, () =>
        digits < 0
          ? new Intl.NumberFormat(locale, { maximumFractionDigits: 3 })
          : new Intl.NumberFormat(locale, {
              minimumFractionDigits: digits,
              maximumFractionDigits: digits,
            }),
      ).format(amount),
    );
  };

  const currency: Formatter = (value, args) => {
    const amount = finite(value);
    const code = args[0];
    const digits = digitsOption(args[1], -1);
    if (amount === undefined || typeof code !== 'string' || !CURRENCY_CODE.test(code)) {
      return undefined;
    }
    if (digits === undefined) return undefined;
    return safely(() =>
      numberFormat(`c|${code}|${String(digits)}`, () =>
        digits < 0
          ? new Intl.NumberFormat(locale, { style: 'currency', currency: code })
          : new Intl.NumberFormat(locale, {
              style: 'currency',
              currency: code,
              minimumFractionDigits: digits,
              maximumFractionDigits: digits,
            }),
      ).format(amount),
    );
  };

  const percent: Formatter = (value, args) => {
    const ratio = finite(value);
    const digits = digitsOption(args[0], 0);
    if (ratio === undefined || digits === undefined) return undefined;
    return safely(() =>
      numberFormat(
        `p|${String(digits)}`,
        () =>
          new Intl.NumberFormat(locale, {
            style: 'percent',
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
          }),
      ).format(ratio),
    );
  };

  const boolean: Formatter = (value, args) => {
    if (typeof value !== 'boolean') return undefined;
    const yes = args[0] === undefined ? 'Yes' : args[0];
    const no = args[1] === undefined ? 'No' : args[1];
    if (typeof yes !== 'string' || typeof no !== 'string') return undefined;
    return value ? yes : no;
  };

  return new Map<string, Formatter>([
    ['date', date],
    ['number', number],
    ['currency', currency],
    ['percent', percent],
    ['boolean', boolean],
  ]);
}

export function registerFormatter(
  registry: FormatterMap,
  name: string,
  formatter: Formatter,
): Diagnostic | undefined {
  if (!isValidRegistryName(name)) {
    return createDiagnostic(
      'INVALID_REGISTRATION',
      'error',
      `invalid formatter name "${name}"`,
      '/name',
    );
  }
  if (registry.has(name)) {
    return createDiagnostic(
      'DUPLICATE_REGISTRATION',
      'error',
      `formatter "${name}" is already registered`,
      '/name',
    );
  }
  registry.set(name, formatter);
  return undefined;
}
