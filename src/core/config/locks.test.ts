import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compileLocks, EMPTY_LOCKS } from './locks.js';

describe('lock patterns', () => {
  it('returns the shared empty lock set when there are no patterns', () => {
    expect(compileLocks(undefined).locks).toBe(EMPTY_LOCKS);
    expect(compileLocks([]).locks).toBe(EMPTY_LOCKS);
    expect(EMPTY_LOCKS.isLocked(['page', 'size'])).toBe(false);
  });
  it('locks every path that the pattern is a prefix of', () => {
    const { locks } = compileLocks(['page']);
    expect(locks.isLocked(['page'])).toBe(true);
    expect(locks.isLocked(['page', 'size'])).toBe(true);
    expect(locks.isLocked(['page', 'margins', 'x'])).toBe(true);
    expect(locks.isLocked(['locale'])).toBe(false);
    expect(locks.isLocked(['pages'])).toBe(false);
  });
  it('matches exact segments and does not lock shorter or sibling paths', () => {
    const { locks } = compileLocks(['page.size', 'style.border.width']);
    expect(locks.isLocked(['page', 'size'])).toBe(true);
    expect(locks.isLocked(['page', 'margins'])).toBe(false);
    expect(locks.isLocked(['page'])).toBe(false);
    expect(locks.isLocked(['style', 'border', 'width'])).toBe(true);
    expect(locks.isLocked(['style', 'border'])).toBe(false);
    expect(locks.isLocked(['style', 'border', 'color'])).toBe(false);
  });
  it('lets * match exactly one segment', () => {
    const { locks } = compileLocks(['tokens.*', '*.fontFamily']);
    expect(locks.isLocked(['tokens', 'brand'])).toBe(true);
    expect(locks.isLocked(['tokens'])).toBe(false);
    expect(locks.isLocked(['style', 'fontFamily'])).toBe(true);
    expect(locks.isLocked(['styles', 'fontFamily'])).toBe(true);
    expect(locks.isLocked(['style', 'color'])).toBe(false);
  });
  it('rejects malformed patterns and keeps the valid ones', () => {
    const result = compileLocks([
      '',
      '.a',
      'a..b',
      'a b',
      'a.',
      'a.b.c.d.e.f.g.h.i.j',
      'page.size',
    ]);
    expect(result.diagnostics.filter((d) => d.severity === 'error')).toHaveLength(6);
    expect(result.diagnostics.every((d) => d.code === 'INVALID_LOCK')).toBe(true);
    expect(result.diagnostics.map((d) => d.path)).toEqual(['/0', '/1', '/2', '/3', '/4', '/5']);
    expect(result.locks.patterns).toEqual(['page.size']);
  });
  it('warns about an unknown root but still applies the pattern', () => {
    const result = compileLocks(['pagee.size'], '/application/locks');
    expect(result.diagnostics).toEqual([
      {
        code: 'INVALID_LOCK',
        severity: 'warning',
        message: 'lock pattern "pagee.size" starts with an unknown root',
        path: '/application/locks/0',
      },
    ]);
    expect(result.locks.isLocked(['pagee', 'size'])).toBe(true);
  });
  it('freezes the lock set', () => {
    const { locks } = compileLocks(['page']);
    expect(Object.isFrozen(locks)).toBe(true);
    expect(Object.isFrozen(locks.patterns)).toBe(true);
  });
  it('never throws for arbitrary pattern strings', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ maxLength: 40 }), { maxLength: 8 }),
        fc.array(fc.string({ maxLength: 6 }), { maxLength: 5 }),
        (patterns, path) => {
          const { locks } = compileLocks(patterns);
          expect(typeof locks.isLocked(path)).toBe('boolean');
        },
      ),
      { numRuns: 500 },
    );
  });
});
