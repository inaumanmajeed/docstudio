import { describe, expect, it } from 'vitest';
import { EXPRESSION_FUNCTIONS, isFunctionName, type Expr } from '../core/index.js';
import { FUNCTION_DESCRIPTORS, FUNCTION_GROUPS } from './descriptors.js';
import {
  addArg,
  defaultCall,
  exprAt,
  isValidExpression,
  kindOf,
  removeArg,
  replaceAt,
  setFallback,
  setFunction,
  setLiteral,
  setOf,
  setPath,
  unwrapCall,
  wrapInCall,
  type EditResult,
  type ExprAt,
} from './expression-edit.js';

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function sitesOf(expr: Expr, prefix: ExprAt = []): ExprAt[] {
  const sites: ExprAt[] = [prefix];
  if (typeof expr === 'object' && expr !== null) {
    if ('fn' in expr) {
      expr.args.forEach((arg, index) => {
        sites.push(...sitesOf(arg, [...prefix, index]));
      });
      if (expr.of !== undefined) sites.push(...sitesOf(expr.of, [...prefix, 'of']));
    } else if (expr.fallback !== undefined) {
      sites.push(...sitesOf(expr.fallback, [...prefix, 'fallback']));
    }
  }
  return sites;
}

const NAMES = Object.keys(EXPRESSION_FUNCTIONS);

describe('function descriptors', () => {
  it('describe every expression function with a known group', () => {
    expect(Object.keys(FUNCTION_DESCRIPTORS).sort()).toEqual([...NAMES].sort());
    for (const descriptor of Object.values(FUNCTION_DESCRIPTORS)) {
      expect(FUNCTION_GROUPS).toContain(descriptor.group);
      expect(descriptor.label.length).toBeGreaterThan(0);
      expect(descriptor.help.length).toBeGreaterThan(0);
    }
  });

  it('create a valid expression for every function', () => {
    for (const name of NAMES) {
      expect(isFunctionName(name)).toBe(true);
      if (isFunctionName(name)) expect(isValidExpression(defaultCall(name)), name).toBe(true);
    }
  });
});

describe('expression edit operations', () => {
  it('builds a path with a fallback and removes it again', () => {
    const path = setPath(null, [], 'customer.name');
    expect(path).toEqual({ ok: true, value: { path: 'customer.name' } });
    if (!path.ok) return;
    const withFallback = setFallback(path.value, [], 'n/a');
    expect(withFallback).toEqual({ ok: true, value: { path: 'customer.name', fallback: 'n/a' } });
    if (!withFallback.ok) return;
    expect(setFallback(withFallback.value, [], undefined)).toEqual({ ok: true, value: path.value });
    expect(setFallback('text', [], 'x').ok).toBe(false);
  });

  it('changes a function and keeps compatible arguments', () => {
    const start: Expr = { fn: 'add', args: [1, 2, 3] };
    const changed = setFunction(start, [], 'sub');
    expect(changed).toEqual({ ok: true, value: { fn: 'sub', args: [1, 2] } });
    expect(setFunction(start, [], 'nope').ok).toBe(false);
    const widened = setFunction({ fn: 'not', args: [true] }, [], 'if');
    expect(widened).toEqual({ ok: true, value: { fn: 'if', args: [true, null, null] } });
  });

  it('respects the arity when adding and removing arguments', () => {
    const start: Expr = { fn: 'sub', args: [1, 2] };
    expect(addArg(start, []).ok).toBe(false);
    expect(removeArg(start, [], 0).ok).toBe(false);
    const added = addArg({ fn: 'add', args: [1, 2] }, []);
    expect(added).toEqual({ ok: true, value: { fn: 'add', args: [1, 2, null] } });
    expect(removeArg({ fn: 'add', args: [1, 2, 3] }, [], 1)).toEqual({
      ok: true,
      value: { fn: 'add', args: [1, 3] },
    });
    expect(removeArg({ fn: 'add', args: [1, 2, 3] }, [], 9).ok).toBe(false);
  });

  it('wraps an expression in a call and unwraps it', () => {
    const inner: Expr = { path: 'price' };
    const wrapped = wrapInCall(inner, [], 'mul');
    expect(wrapped).toEqual({ ok: true, value: { fn: 'mul', args: [{ path: 'price' }, null] } });
    if (!wrapped.ok) return;
    expect(unwrapCall(wrapped.value, [])).toEqual({ ok: true, value: inner });
    expect(unwrapCall(inner, []).ok).toBe(false);
  });

  it('allows a per item part only on aggregates', () => {
    const sum: Expr = { fn: 'sum', args: [{ path: 'items' }] };
    expect(setOf(sum, [], { path: 'price' })).toEqual({
      ok: true,
      value: { fn: 'sum', args: [{ path: 'items' }], of: { path: 'price' } },
    });
    expect(setOf({ fn: 'add', args: [1, 2] }, [], 1).ok).toBe(false);
    expect(setOf(sum, [], undefined)).toEqual({ ok: true, value: sum });
  });

  it('edits nested positions and refuses missing ones', () => {
    const start: Expr = {
      fn: 'if',
      args: [{ fn: 'gt', args: [{ path: 'total' }, 0] }, 'yes', 'no'],
    };
    const edited = setLiteral(start, [0, 1], 100);
    expect(edited.ok).toBe(true);
    expect(exprAt(start, [0, 1])).toBe(0);
    if (edited.ok) expect(exprAt(edited.value, [0, 1])).toBe(100);
    expect(replaceAt(start, [7], 1).ok).toBe(false);
    expect(kindOf(exprAt(start, [0]))).toBe('call');
    expect(kindOf(exprAt(start, [0, 0]))).toBe('path');
    expect(kindOf(exprAt(start, [1]))).toBe('literal');
  });

  it('rejects results that are not valid expressions', () => {
    expect(setPath(null, [], '$unknown.x').ok).toBe(false);
    expect(setPath(null, [], '__proto__.x').ok).toBe(false);
  });

  it('keeps every result valid and never mutates its input (seeded property test)', () => {
    const next = seeded(7);
    const pick = <T>(items: readonly T[]): T => {
      const item = items[Math.floor(next() * items.length)];
      if (item === undefined) throw new Error('nothing to pick');
      return item;
    };
    let accepted = 0;
    let refused = 0;
    for (let run = 0; run < 80; run += 1) {
      let current: Expr = null;
      for (let step = 0; step < 25; step += 1) {
        const frozen = deepFreeze(structuredClone(current));
        const before = JSON.stringify(frozen);
        const at = pick(sitesOf(frozen));
        let result: EditResult;
        switch (Math.floor(next() * 9)) {
          case 0:
            result = setLiteral(frozen, at, pick([1, 'x', true, null, 0, '']));
            break;
          case 1:
            result = setPath(
              frozen,
              at,
              pick(['a', 'a.b', 'items[0].x', '$root.z', '$index', '$bad']),
            );
            break;
          case 2:
            result = setFunction(frozen, at, pick([...NAMES, 'nope']));
            break;
          case 3:
            result = addArg(frozen, at);
            break;
          case 4:
            result = removeArg(frozen, at, Math.floor(next() * 4));
            break;
          case 5:
            result = wrapInCall(frozen, at, pick(NAMES));
            break;
          case 6:
            result = unwrapCall(frozen, at);
            break;
          case 7:
            result = setFallback(
              frozen,
              at,
              next() < 0.3 ? undefined : pick(['fb', 3, { path: 'q' }]),
            );
            break;
          default:
            result = setOf(frozen, at, next() < 0.3 ? undefined : pick([{ path: 'p' }, 2]));
            break;
        }
        expect(JSON.stringify(frozen)).toBe(before);
        if (result.ok) {
          accepted += 1;
          expect(isValidExpression(result.value)).toBe(true);
          current = result.value;
        } else {
          refused += 1;
        }
      }
    }
    expect(accepted).toBeGreaterThan(200);
    expect(refused).toBeGreaterThan(50);
  });
});
