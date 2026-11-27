import { describe, expect, it } from 'vitest';
import type { Expression } from '../expr/compiled.js';
import { rootScope, type Scope } from '../expr/evaluate.js';
import { parseExpression } from '../expr/parse.js';
import type { JsonValue } from '../json.js';
import { createBinder } from './binder.js';
import { createItemCursor, enterItem, enterProps } from './scopes.js';

const DATA: JsonValue = {
  company: 'ACME',
  orders: [
    {
      id: 'o1',
      lines: [
        { sku: 'a', parts: [{ n: 1 }, { n: 2 }] },
        { sku: 'b', parts: [] },
      ],
    },
    { id: 'o2', lines: [] },
  ],
};

function compile(path: string): Expression {
  const parsed = parseExpression({ path });
  if (parsed.expression === undefined) throw new Error('parse failed');
  return parsed.expression;
}

function rowsOf(value: JsonValue | undefined, key: string): JsonValue[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('not an object');
  const member = value[key];
  if (!Array.isArray(member)) throw new Error('not an array');
  return member;
}

describe('scopes', () => {
  const binder = createBinder({ policy: 'error' });
  const text = (path: string, scope: Scope): string => binder.bindText(compile(path), scope).text;

  it('resolves nested repeaters three levels deep with parent chains, index, count and rows', () => {
    const top = rootScope(DATA, { title: 'T' });
    const orders = rowsOf(DATA, 'orders');
    const orderCursor = createItemCursor(top, orders);
    const order = orderCursor.at(0);
    expect(text('id', order)).toBe('o1');
    expect(text('$index', order)).toBe('0');
    expect(text('$count', order)).toBe('2');
    expect(text('$root.company', order)).toBe('ACME');
    expect(text('$props.title', order)).toBe('T');

    const lines = rowsOf(orders[0], 'lines');
    const line = createItemCursor(order, lines).at(0);
    expect(text('sku', line)).toBe('a');
    expect(text('$parent.id', line)).toBe('o1');
    expect(text('$count', line)).toBe('2');

    const parts = rowsOf(lines[0], 'parts');
    const partCursor = createItemCursor(line, parts);
    const second = partCursor.at(1);
    expect(text('n', second)).toBe('2');
    expect(text('$index', second)).toBe('1');
    expect(text('$count', second)).toBe('2');
    expect(text('$parent.sku', second)).toBe('a');
    expect(text('$parent.$parent.id', second)).toBe('o1');
    expect(text('$root.company', second)).toBe('ACME');
    expect(text('$props.title', second)).toBe('T');
    expect(binder.report().diagnostics).toEqual([]);
  });
  it('reports a missing grand-parent when there is none', () => {
    const missing = createBinder({ policy: 'warn' });
    const result = missing.bindText(compile('$parent.$parent.id'), rootScope(DATA));
    expect(result.state).toBe('missing');
  });
  it('reuses one scope object per cursor, valid until the next step', () => {
    const rows: JsonValue[] = [{ v: 'a' }, { v: 'b' }];
    const cursor = createItemCursor(rootScope(null), rows);
    const first = cursor.at(0);
    expect(text('v', first)).toBe('a');
    const second = cursor.at(1);
    expect(second).toBe(first);
    expect(text('v', second)).toBe('b');
    expect(text('$index', second)).toBe('1');
  });
  it('creates independent scopes with enterItem and enterProps', () => {
    const top = rootScope(DATA);
    const rows = rowsOf(DATA, 'orders');
    const a = enterItem(top, rows[0] ?? null, 0, rows);
    const b = enterItem(top, rows[1] ?? null, 1, rows);
    expect(text('id', a)).toBe('o1');
    expect(text('id', b)).toBe('o2');
    expect(a).not.toBe(b);
    const withProps = enterProps(a, { label: 'L' });
    expect(text('$props.label', withProps)).toBe('L');
    expect(text('id', withProps)).toBe('o1');
    expect(text('$index', withProps)).toBe('0');
  });
  it('yields null for an index outside the rows', () => {
    const cursor = createItemCursor(rootScope(null), [{ v: 1 }]);
    expect(cursor.at(5).current).toBeNull();
  });
});
