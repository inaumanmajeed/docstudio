import type { Expr } from '../core/index.js';
import type { FormatOption, FormatterDescriptor } from './descriptors.js';
import { isValidExpression } from './expression-edit.js';

export interface FormatCall {
  readonly name: string;
  readonly value: Expr;
  readonly options: readonly Expr[];
}

export type FormatResult =
  { readonly ok: true; readonly value: Expr } | { readonly ok: false; readonly reason: string };

function fail(reason: string): FormatResult {
  return { ok: false, reason };
}

function done(expr: Expr): FormatResult {
  return isValidExpression(expr)
    ? { ok: true, value: expr }
    : fail('the result is not a valid expression');
}

export function parseFormatCall(expr: Expr): FormatCall | undefined {
  if (typeof expr !== 'object' || expr === null || !('fn' in expr) || expr.fn !== 'format') {
    return undefined;
  }
  const [name, value, ...options] = expr.args;
  if (typeof name !== 'string' || value === undefined) return undefined;
  return { name, value, options };
}

function defaultFor(option: FormatOption): Expr | undefined {
  if (option.fallback !== undefined) return option.fallback;
  return undefined;
}

export function applyFormat(value: Expr, descriptor: FormatterDescriptor): FormatResult {
  const options: Expr[] = [];
  descriptor.options.forEach((option, position) => {
    if (!option.required) return;
    for (let fill = options.length; fill < position; fill += 1) {
      options.push(defaultFor(descriptor.options[fill] ?? option) ?? null);
    }
    options.push(defaultFor(option) ?? '');
  });
  return done({ fn: 'format', args: [descriptor.name, value, ...options] });
}

export function changeFormatter(call: FormatCall, descriptor: FormatterDescriptor): FormatResult {
  return applyFormat(call.value, descriptor);
}

export function removeFormat(call: FormatCall): Expr {
  return call.value;
}

export function validateOption(option: FormatOption, value: Expr): string | undefined {
  if (option.kind === 'integer') {
    if (typeof value !== 'number' || !Number.isInteger(value))
      return `${option.label} must be a whole number`;
    if (option.min !== undefined && value < option.min)
      return `${option.label} must be at least ${String(option.min)}`;
    if (option.max !== undefined && value > option.max)
      return `${option.label} must be at most ${String(option.max)}`;
    return undefined;
  }
  if (typeof value !== 'string') return `${option.label} must be text`;
  if (option.kind === 'select') {
    return option.options?.includes(value) === true
      ? undefined
      : `${option.label} must be one of ${(option.options ?? []).join(', ')}`;
  }
  if (option.pattern !== undefined && !new RegExp(option.pattern).test(value)) {
    return `${option.label} is not valid`;
  }
  if (value === '' && option.required) return `${option.label} is required`;
  return undefined;
}

export function setFormatOption(
  call: FormatCall,
  descriptor: FormatterDescriptor,
  key: string,
  value: Expr | undefined,
): FormatResult {
  const position = descriptor.options.findIndex((option) => option.key === key);
  const option = descriptor.options[position];
  if (option === undefined) return fail(`${key} is not an option of ${descriptor.name}`);
  const next: (Expr | undefined)[] = descriptor.options.map((_, index) => call.options[index]);
  if (value === undefined) {
    if (option.required) return fail(`${option.label} is required`);
    next[position] = undefined;
  } else {
    const problem = validateOption(option, value);
    if (problem !== undefined) return fail(problem);
    next[position] = value;
  }
  let last = -1;
  next.forEach((entry, index) => {
    if (entry !== undefined) last = index;
  });
  const options: Expr[] = [];
  for (let index = 0; index <= last; index += 1) {
    const entry = next[index];
    const own = descriptor.options[index];
    options.push(entry ?? (own === undefined ? null : (defaultFor(own) ?? null)));
  }
  return done({ fn: 'format', args: [descriptor.name, call.value, ...options] });
}

export function optionValue(call: FormatCall, index: number): Expr | undefined {
  return call.options[index];
}
