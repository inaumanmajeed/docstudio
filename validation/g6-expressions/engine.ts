export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export type Expr = null | boolean | number | string | PathExpr | CallExpr;

export interface PathExpr {
  readonly path: string;
  readonly fallback?: Expr;
}

export interface CallExpr {
  readonly fn: string;
  readonly args: readonly Expr[];
  readonly of?: Expr;
}

export interface Diagnostic {
  readonly code:
    | 'INVALID_EXPRESSION'
    | 'UNKNOWN_FUNCTION'
    | 'ARITY'
    | 'LIMIT_EXCEEDED'
    | 'TYPE_ERROR'
    | 'DIVISION_BY_ZERO'
    | 'NON_FINITE'
    | 'UNSAFE_PATH'
    | 'INVALID_PATH'
    | 'UNKNOWN_FORMATTER';
  readonly message: string;
}

export interface Limits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxArrayLength: number;
  readonly maxStringLength: number;
  readonly maxSteps: number;
}

export const DEFAULT_LIMITS: Limits = {
  maxDepth: 32,
  maxNodes: 2000,
  maxArrayLength: 100_000,
  maxStringLength: 100_000,
  maxSteps: 1_000_000,
};

export interface Scope {
  readonly root: JsonValue;
  readonly current: JsonValue;
  readonly parent?: Scope;
  readonly index?: number;
  readonly rows?: readonly JsonValue[];
}

export type Formatter = (value: JsonValue, options: readonly JsonValue[]) => string | undefined;

export interface EvalOptions {
  readonly limits?: Limits;
  readonly formatters?: Readonly<Record<string, Formatter>>;
}

export type Value = JsonValue | undefined;

export interface Evaluation {
  readonly value: Value;
  readonly diagnostics: Diagnostic[];
}

const ARITY: Readonly<Record<string, readonly [number, number]>> = {
  add: [2, 64],
  sub: [2, 2],
  mul: [2, 64],
  div: [2, 2],
  mod: [2, 2],
  round: [1, 2],
  abs: [1, 1],
  number: [1, 1],
  min: [1, 64],
  max: [1, 64],
  eq: [2, 2],
  ne: [2, 2],
  gt: [2, 2],
  gte: [2, 2],
  lt: [2, 2],
  lte: [2, 2],
  and: [1, 64],
  or: [1, 64],
  not: [1, 1],
  if: [3, 3],
  coalesce: [1, 64],
  exists: [1, 1],
  isEmpty: [1, 1],
  contains: [2, 2],
  in: [2, 2],
  concat: [1, 64],
  upper: [1, 1],
  lower: [1, 1],
  trim: [1, 1],
  length: [1, 1],
  substr: [2, 3],
  sum: [1, 1],
  avg: [1, 1],
  count: [1, 1],
  format: [2, 8],
};

const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_PATH_LENGTH = 256;
const MAX_PATH_SEGMENTS = 32;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface ParseResult {
  readonly expr: Expr | undefined;
  readonly diagnostics: Diagnostic[];
}

export function parseExpr(input: unknown, limits: Limits = DEFAULT_LIMITS): ParseResult {
  const diagnostics: Diagnostic[] = [];
  let nodes = 0;
  const fail = (code: Diagnostic['code'], message: string): Expr | undefined => {
    diagnostics.push({ code, message });
    return undefined;
  };

  const walk = (node: unknown, depth: number): Expr | undefined => {
    nodes += 1;
    if (nodes > limits.maxNodes) return fail('LIMIT_EXCEEDED', 'expression has too many nodes');
    if (depth > limits.maxDepth) return fail('LIMIT_EXCEEDED', 'expression is nested too deeply');
    if (node === null || typeof node === 'boolean') return node;
    if (typeof node === 'number') {
      return Number.isFinite(node) ? node : fail('INVALID_EXPRESSION', 'non-finite number literal');
    }
    if (typeof node === 'string') {
      return node.length <= limits.maxStringLength
        ? node
        : fail('LIMIT_EXCEEDED', 'string literal too long');
    }
    if (!isRecord(node))
      return fail('INVALID_EXPRESSION', 'expression must be a literal or an object');
    const keys = Object.keys(node);
    if ('path' in node) {
      if (keys.some((k) => k !== 'path' && k !== 'fallback'))
        return fail('INVALID_EXPRESSION', 'unexpected key in path expression');
      if (typeof node['path'] !== 'string')
        return fail('INVALID_EXPRESSION', 'path must be a string');
      const path = node['path'];
      if (path.length === 0 || path.length > MAX_PATH_LENGTH)
        return fail('INVALID_EXPRESSION', 'path length out of range');
      if (!('fallback' in node)) return { path };
      const fallback = walk(node['fallback'], depth + 1);
      return fallback === undefined && node['fallback'] !== undefined
        ? undefined
        : { path, fallback: fallback ?? null };
    }
    if ('fn' in node) {
      if (keys.some((k) => k !== 'fn' && k !== 'args' && k !== 'of'))
        return fail('INVALID_EXPRESSION', 'unexpected key in call expression');
      const fn = node['fn'];
      if (typeof fn !== 'string' || !Object.hasOwn(ARITY, fn))
        return fail('UNKNOWN_FUNCTION', `unknown function ${String(fn)}`);
      const args = node['args'];
      if (!Array.isArray(args)) return fail('INVALID_EXPRESSION', 'args must be an array');
      const range = ARITY[fn];
      if (range === undefined || args.length < range[0] || args.length > range[1])
        return fail('ARITY', `wrong argument count for ${fn}`);
      const parsedArgs: Expr[] = [];
      for (const arg of args) {
        const parsed = walk(arg, depth + 1);
        if (parsed === undefined) return undefined;
        parsedArgs.push(parsed);
      }
      if (!('of' in node)) return { fn, args: parsedArgs };
      const of = walk(node['of'], depth + 1);
      return of === undefined ? undefined : { fn, args: parsedArgs, of };
    }
    return fail('INVALID_EXPRESSION', 'object must have a path or fn key');
  };

  const expr = walk(input, 0);
  return { expr, diagnostics };
}

function parsePath(path: string): string[] | undefined {
  const segments: string[] = [];
  for (const part of path.split('.')) {
    const match = /^([^[\]]*)((?:\[\d+\])*)$/.exec(part);
    if (match === null) return undefined;
    if (match[1] !== undefined && match[1].length > 0) segments.push(match[1]);
    for (const idx of (match[2] ?? '').matchAll(/\[(\d+)\]/g)) segments.push(idx[1] ?? '0');
    if ((match[1] ?? '').length === 0 && (match[2] ?? '').length === 0) return undefined;
  }
  return segments.length <= MAX_PATH_SEGMENTS ? segments : undefined;
}

function lookup(start: JsonValue | undefined, segments: readonly string[]): Value {
  let node: JsonValue | undefined = start;
  for (const segment of segments) {
    if (node === undefined || node === null) return undefined;
    if (Array.isArray(node)) {
      if (!/^\d+$/.test(segment)) return undefined;
      node = node[Number(segment)];
    } else if (typeof node === 'object') {
      node = Object.hasOwn(node, segment) ? node[segment] : undefined;
    } else {
      return undefined;
    }
  }
  return node;
}

function isTruthy(value: Value): boolean {
  if (value === undefined || value === null || value === false || value === 0 || value === '')
    return false;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function isEmpty(value: Value): boolean {
  if (value === undefined || value === null || value === '') return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') return Object.keys(value).length === 0;
  return false;
}

function roundHalfAwayFromZero(value: number, digits: number): number {
  const sign = value < 0 ? -1 : 1;
  const shifted = Number(`${String(Math.abs(value))}e${String(digits)}`);
  return sign * Number(`${String(Math.round(shifted))}e-${String(digits)}`) || 0;
}

export function evaluate(expr: Expr, scope: Scope, options: EvalOptions = {}): Evaluation {
  const limits = options.limits ?? DEFAULT_LIMITS;
  const diagnostics: Diagnostic[] = [];
  let steps = 0;
  const state = { aborted: false };

  const report = (code: Diagnostic['code'], message: string): Value => {
    diagnostics.push({ code, message });
    return undefined;
  };

  const resolvePath = (path: string, current: Scope): Value => {
    let scope0 = current;
    let rest = path;
    while (rest.startsWith('$parent')) {
      if (scope0.parent === undefined) return undefined;
      scope0 = scope0.parent;
      rest = rest.slice('$parent'.length).replace(/^\./, '');
    }
    if (rest.startsWith('$root')) {
      const remainder = rest.slice('$root'.length).replace(/^\./, '');
      return remainder === '' ? scope0.root : resolveSegments(remainder, scope0.root);
    }
    if (rest === '$index') return scope0.index;
    if (rest === '$rows') return scope0.rows === undefined ? undefined : [...scope0.rows];
    if (rest === '$count') return scope0.rows?.length;
    return resolveSegments(rest, scope0.current);
  };

  const resolveSegments = (path: string, from: JsonValue): Value => {
    const segments = parsePath(path);
    if (segments === undefined) return report('INVALID_PATH', `malformed path ${path}`);
    if (segments.some((s) => FORBIDDEN_SEGMENTS.has(s)))
      return report('UNSAFE_PATH', `forbidden path segment in ${path}`);
    return lookup(from, segments);
  };

  const num = (value: Value, fn: string): number | undefined => {
    if (value === undefined || value === null) return undefined;
    if (typeof value === 'number') return value;
    report('TYPE_ERROR', `${fn} expects numbers`);
    return undefined;
  };

  const finite = (value: number, fn: string): number | undefined => {
    if (Number.isFinite(value)) return value;
    report('NON_FINITE', `${fn} produced a non-finite result`);
    return undefined;
  };

  const items = (value: Value, fn: string): readonly JsonValue[] | undefined => {
    if (value === undefined || value === null) return undefined;
    if (!Array.isArray(value)) {
      report('TYPE_ERROR', `${fn} expects an array`);
      return undefined;
    }
    if (value.length > limits.maxArrayLength) {
      report('LIMIT_EXCEEDED', `${fn} array too long`);
      return undefined;
    }
    return value;
  };

  const ev = (node: Expr, current: Scope): Value => {
    steps += 1;
    if (steps > limits.maxSteps) {
      if (!state.aborted) report('LIMIT_EXCEEDED', 'evaluation step limit exceeded');
      state.aborted = true;
      return undefined;
    }
    if (state.aborted) return undefined;
    if (node === null || typeof node !== 'object') return node;
    if ('path' in node) {
      const found = resolvePath(node.path, current);
      return found === undefined && node.fallback !== undefined
        ? ev(node.fallback, current)
        : found;
    }
    return call(node, current);
  };

  const perItem = (list: readonly JsonValue[], of: Expr | undefined, current: Scope): Value[] =>
    list.map((item, index) => {
      if (of === undefined) return item;
      return ev(of, { root: current.root, current: item, parent: current, index, rows: list });
    });

  const call = (node: CallExpr, current: Scope): Value => {
    const { fn, args } = node;
    const a = (i: number): Value => {
      const arg = args[i];
      return arg === undefined ? undefined : ev(arg, current);
    };
    switch (fn) {
      case 'add':
      case 'mul': {
        let acc = fn === 'add' ? 0 : 1;
        for (let i = 0; i < args.length; i += 1) {
          const n = num(a(i), fn);
          if (n === undefined) return undefined;
          acc = fn === 'add' ? acc + n : acc * n;
        }
        return finite(acc, fn);
      }
      case 'sub':
      case 'div':
      case 'mod': {
        const x = num(a(0), fn);
        const y = num(a(1), fn);
        if (x === undefined || y === undefined) return undefined;
        if (fn === 'sub') return finite(x - y, fn);
        if (y === 0) return report('DIVISION_BY_ZERO', `${fn} by zero`);
        return finite(fn === 'div' ? x / y : x % y, fn);
      }
      case 'round': {
        const x = num(a(0), fn);
        const d = args.length > 1 ? num(a(1), fn) : 0;
        if (x === undefined || d === undefined) return undefined;
        if (!Number.isInteger(d) || d < 0 || d > 10)
          return report('TYPE_ERROR', 'round digits must be an integer from 0 to 10');
        return finite(roundHalfAwayFromZero(x, d), fn);
      }
      case 'abs': {
        const x = num(a(0), fn);
        return x === undefined ? undefined : Math.abs(x);
      }
      case 'number': {
        const v = a(0);
        if (typeof v === 'number') return v;
        if (typeof v !== 'string')
          return v === undefined || v === null
            ? undefined
            : report('TYPE_ERROR', 'number expects a string or number');
        if (!/^\s*-?\d+(\.\d+)?\s*$/.test(v)) return report('TYPE_ERROR', 'not a decimal number');
        return finite(Number(v), fn);
      }
      case 'min':
      case 'max': {
        if (args.length === 1) {
          const list = items(a(0), fn);
          if (list === undefined) return undefined;
          const values = perItem(list, node.of, current).filter(
            (v): v is number => typeof v === 'number',
          );
          if (values.length === 0) return undefined;
          return fn === 'min' ? Math.min(...values) : Math.max(...values);
        }
        const values: number[] = [];
        for (let i = 0; i < args.length; i += 1) {
          const n = num(a(i), fn);
          if (n === undefined) return undefined;
          values.push(n);
        }
        return fn === 'min' ? Math.min(...values) : Math.max(...values);
      }
      case 'sum':
      case 'avg':
      case 'count': {
        const list = items(a(0), fn);
        if (list === undefined) return undefined;
        const values = perItem(list, node.of, current);
        if (fn === 'count')
          return node.of === undefined ? list.length : values.filter(isTruthy).length;
        let total = 0;
        let counted = 0;
        for (const v of values) {
          if (v === undefined || v === null) continue;
          if (typeof v !== 'number') {
            report('TYPE_ERROR', `${fn} skipped a non-number item`);
            continue;
          }
          total += v;
          counted += 1;
        }
        if (fn === 'sum') return finite(total, fn);
        return counted === 0 ? undefined : finite(total / counted, fn);
      }
      case 'eq':
      case 'ne': {
        const x = a(0);
        const y = a(1);
        const same =
          x === y ||
          (x !== undefined && y !== undefined && JSON.stringify(x) === JSON.stringify(y));
        return fn === 'eq' ? same : !same;
      }
      case 'gt':
      case 'gte':
      case 'lt':
      case 'lte': {
        const x = a(0);
        const y = a(1);
        if (x === undefined || y === undefined || x === null || y === null) return undefined;
        if (typeof x === 'number' && typeof y === 'number') {
          return fn === 'gt' ? x > y : fn === 'gte' ? x >= y : fn === 'lt' ? x < y : x <= y;
        }
        if (typeof x === 'string' && typeof y === 'string') {
          return fn === 'gt' ? x > y : fn === 'gte' ? x >= y : fn === 'lt' ? x < y : x <= y;
        }
        return report('TYPE_ERROR', `${fn} compares two numbers or two strings`);
      }
      case 'and':
      case 'or': {
        for (let i = 0; i < args.length; i += 1) {
          const truthy = isTruthy(a(i));
          if (fn === 'and' && !truthy) return false;
          if (fn === 'or' && truthy) return true;
        }
        return fn === 'and';
      }
      case 'not':
        return !isTruthy(a(0));
      case 'if':
        return isTruthy(a(0)) ? a(1) : a(2);
      case 'coalesce': {
        for (let i = 0; i < args.length; i += 1) {
          const v = a(i);
          if (v !== undefined && v !== null) return v;
        }
        return undefined;
      }
      case 'exists':
        return a(0) !== undefined;
      case 'isEmpty':
        return isEmpty(a(0));
      case 'contains': {
        const x = a(0);
        const y = a(1);
        if (typeof x === 'string' && typeof y === 'string') return x.includes(y);
        if (Array.isArray(x))
          return y !== undefined && x.some((e) => JSON.stringify(e) === JSON.stringify(y));
        return false;
      }
      case 'in': {
        const x = a(0);
        const list = a(1);
        return (
          Array.isArray(list) &&
          x !== undefined &&
          list.some((e) => JSON.stringify(e) === JSON.stringify(x))
        );
      }
      case 'concat': {
        let out = '';
        for (let i = 0; i < args.length; i += 1) {
          const v = a(i);
          if (v === undefined || v === null) continue;
          out +=
            typeof v === 'string'
              ? v
              : typeof v === 'number' || typeof v === 'boolean'
                ? String(v)
                : '';
          if (out.length > limits.maxStringLength)
            return report('LIMIT_EXCEEDED', 'concat result too long');
        }
        return out;
      }
      case 'upper':
      case 'lower':
      case 'trim': {
        const v = a(0);
        if (typeof v !== 'string')
          return v === undefined || v === null
            ? undefined
            : report('TYPE_ERROR', `${fn} expects a string`);
        return fn === 'upper' ? v.toUpperCase() : fn === 'lower' ? v.toLowerCase() : v.trim();
      }
      case 'length': {
        const v = a(0);
        if (typeof v === 'string' || Array.isArray(v)) return v.length;
        return v === undefined || v === null
          ? undefined
          : report('TYPE_ERROR', 'length expects a string or array');
      }
      case 'substr': {
        const v = a(0);
        const start = num(a(1), fn);
        const len = args.length > 2 ? num(a(2), fn) : undefined;
        if (typeof v !== 'string' || start === undefined) return undefined;
        return len === undefined ? v.slice(start) : v.slice(start, start + len);
      }
      case 'format': {
        const nameValue = a(0);
        const value = a(1);
        if (typeof nameValue !== 'string' || value === undefined || value === null)
          return undefined;
        const formatter =
          options.formatters !== undefined && Object.hasOwn(options.formatters, nameValue)
            ? options.formatters[nameValue]
            : undefined;
        if (formatter === undefined)
          return report('UNKNOWN_FORMATTER', `unknown formatter ${nameValue}`);
        const extra: JsonValue[] = [];
        for (let i = 2; i < args.length; i += 1) {
          const v = a(i);
          if (v !== undefined) extra.push(v);
        }
        return formatter(value, extra);
      }
      default:
        return report('UNKNOWN_FUNCTION', `unknown function ${fn}`);
    }
  };

  const value = ev(expr, scope);
  return { value: state.aborted ? undefined : value, diagnostics };
}

export function rootScope(data: JsonValue): Scope {
  return { root: data, current: data };
}

export function isJsonValue(value: unknown): value is JsonValue {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJsonValue);
  if (isRecord(value)) return Object.values(value).every(isJsonValue);
  return false;
}
