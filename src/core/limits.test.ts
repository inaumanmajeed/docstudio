import { describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS, LIMIT_CEILINGS, LIMIT_NAMES, normalizeLimits } from './limits.js';

describe('limits', () => {
  it('returns the frozen defaults when no overrides are given', () => {
    const result = normalizeLimits();
    expect(result.limits).toBe(DEFAULT_LIMITS);
    expect(result.diagnostics).toEqual([]);
    expect(Object.isFrozen(DEFAULT_LIMITS)).toBe(true);
  });
  it('names every limit exactly once', () => {
    expect([...LIMIT_NAMES].sort()).toEqual(Object.keys(DEFAULT_LIMITS).sort());
  });
  it('keeps every default at or below its ceiling', () => {
    for (const name of LIMIT_NAMES) {
      expect(DEFAULT_LIMITS[name]).toBeLessThanOrEqual(LIMIT_CEILINGS[name]);
      expect(DEFAULT_LIMITS[name]).toBeGreaterThanOrEqual(1);
    }
  });
  it('applies valid overrides and freezes the result', () => {
    const { limits, diagnostics } = normalizeLimits({ maxJsonDepth: 16, maxDiagnostics: 5 });
    expect(limits.maxJsonDepth).toBe(16);
    expect(limits.maxDiagnostics).toBe(5);
    expect(limits.maxJsonNodes).toBe(DEFAULT_LIMITS.maxJsonNodes);
    expect(diagnostics).toEqual([]);
    expect(Object.isFrozen(limits)).toBe(true);
  });
  it('ignores invalid values with an error diagnostic', () => {
    const { limits, diagnostics } = normalizeLimits({
      maxJsonDepth: 0,
      maxJsonNodes: 1.5,
      maxStringLength: '10',
      maxArrayLength: Number.NaN,
      maxObjectKeys: Number.MAX_SAFE_INTEGER,
    });
    expect(limits).toEqual(DEFAULT_LIMITS);
    expect(diagnostics).toHaveLength(5);
    expect(diagnostics.every((d) => d.code === 'INVALID_LIMIT' && d.severity === 'error')).toBe(
      true,
    );
    expect(diagnostics.map((d) => d.path).sort()).toEqual([
      '/maxArrayLength',
      '/maxJsonDepth',
      '/maxJsonNodes',
      '/maxObjectKeys',
      '/maxStringLength',
    ]);
  });
  it('warns about unknown limit names, including an own __proto__ key, and does not apply them', () => {
    const hostile: unknown = JSON.parse('{"maxEverything":5,"__proto__":{"maxJsonDepth":1}}');
    const { limits, diagnostics } = normalizeLimits(hostile);
    expect(limits).toEqual(DEFAULT_LIMITS);
    expect(diagnostics.map((d) => d.severity)).toEqual(['warning', 'warning']);
    expect(Object.keys(Object.prototype)).toEqual([]);
  });
  it('rejects objects with a non-plain prototype', () => {
    const result = normalizeLimits({ __proto__: { maxJsonDepth: 1 } });
    expect(result.limits).toBe(DEFAULT_LIMITS);
    expect(result.diagnostics[0]?.severity).toBe('error');
  });
  it('rejects non-object overrides', () => {
    for (const bad of [null, 5, 'x', [1, 2]]) {
      const result = normalizeLimits(bad);
      expect(result.limits).toBe(DEFAULT_LIMITS);
      expect(result.diagnostics[0]?.code).toBe('INVALID_LIMIT');
    }
  });
  it('does not read inherited properties', () => {
    const inherited: unknown = Object.create({ maxJsonDepth: 2 });
    const result = normalizeLimits(inherited);
    expect(result.limits).toBe(DEFAULT_LIMITS);
  });
});
