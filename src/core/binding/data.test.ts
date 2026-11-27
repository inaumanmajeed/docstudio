import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { normalizeLimits } from '../limits.js';
import { checkJsonData } from './data.js';

describe('arbitrary JSON data', () => {
  it('accepts any JSON shape with no schema', () => {
    for (const data of [
      null,
      1,
      'x',
      [],
      {},
      [1, [2, [3]]],
      { a: { b: { c: [1, 2, { d: null }] } } },
      { 'weird key': 1, '': 2, '0': 3 },
    ]) {
      expect(checkJsonData(data)).toEqual([]);
    }
  });
  it('does not apply the template-node limit to data', () => {
    const rows = Array.from({ length: 20_000 }, (_, i) => ({
      id: `r${String(i)}`,
      type: 'invoice',
      amount: i,
    }));
    expect(checkJsonData({ rows })).toEqual([]);
  });
  it('bounds depth, node count, strings, arrays and keys', () => {
    const tight = (overrides: Record<string, number>) => normalizeLimits(overrides).limits;
    expect(checkJsonData([[[1]]], tight({ maxJsonDepth: 2 }))[0]?.code).toBe('LIMIT_EXCEEDED');
    expect(checkJsonData([1, 2, 3, 4], tight({ maxJsonNodes: 3 }))[0]?.code).toBe('LIMIT_EXCEEDED');
    expect(checkJsonData('abcdef', tight({ maxStringLength: 5 }))[0]?.code).toBe('LIMIT_EXCEEDED');
    expect(checkJsonData([1, 2, 3], tight({ maxArrayLength: 2 }))[0]?.code).toBe('LIMIT_EXCEEDED');
    expect(checkJsonData({ a: 1, b: 2 }, tight({ maxObjectKeys: 1 }))[0]?.code).toBe(
      'LIMIT_EXCEEDED',
    );
  });
  it('reports non-JSON values with a pointer and never throws', () => {
    const cyclic: Record<string, unknown> = {};
    cyclic['self'] = cyclic;
    const result = checkJsonData({ rows: [{ ok: 1 }, { bad: () => 1 }] });
    expect(result[0]).toMatchObject({ code: 'INVALID_JSON_VALUE', path: '/rows/1/bad' });
    expect(checkJsonData(cyclic)[0]?.code).toBe('LIMIT_EXCEEDED');
    let deep: unknown = 1;
    for (let i = 0; i < 10_000; i += 1) deep = [deep];
    expect(checkJsonData(deep)[0]?.code).toBe('LIMIT_EXCEEDED');
  });
  it('treats hostile keys as ordinary data', () => {
    const data: unknown = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":1},"rows":[{"__proto__":1}]}',
    );
    expect(checkJsonData(data)).toEqual([]);
    expect(Object.keys(Object.prototype)).toEqual([]);
  });
  it('never throws for arbitrary values', () => {
    fc.assert(
      fc.property(
        fc.anything({
          withBigInt: true,
          withDate: true,
          withMap: true,
          withNullPrototype: true,
          withSparseArray: true,
        }),
        (value) => {
          expect(Array.isArray(checkJsonData(value))).toBe(true);
        },
      ),
      { numRuns: 500 },
    );
  });
});
