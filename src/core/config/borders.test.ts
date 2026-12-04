import { describe, expect, it } from 'vitest';
import type { Style } from '../template/types.js';
import { compileLocks } from './locks.js';
import { mergeResolved, resolveStyleLayer, type StyleContext } from './styles.js';
import type { TokenMap } from './types.js';

function context(tokens: TokenMap = {}, locks: readonly string[] = []): StyleContext {
  return { tokens, locks: compileLocks(locks).locks, enforceLocks: true, diagnostics: [] };
}

const codes = (ctx: StyleContext): string[] => ctx.diagnostics.map((d) => d.code);

describe('resolving border sides', () => {
  it('keeps only the sides that were given and resolves color tokens', () => {
    const ctx = context({ brand: '#112233' });
    const resolved = resolveStyleLayer(
      {
        border: {
          width: 0.3,
          top: { width: 1, color: { token: 'brand' }, style: 'dashed' },
          end: { style: 'none' },
        },
      },
      ctx,
      '/n',
    );
    expect(resolved.border).toEqual({
      width: 0.3,
      top: { width: 1, color: '#112233', style: 'dashed' },
      end: { style: 'none' },
    });
    expect(ctx.diagnostics).toEqual([]);
  });

  it('leaves a border without sides exactly as before', () => {
    const resolved = resolveStyleLayer(
      { border: { width: 1, color: '#000000', style: 'solid', radius: 2 } },
      context(),
      '/n',
    );
    expect(resolved.border).toEqual({ width: 1, color: '#000000', style: 'solid', radius: 2 });
  });

  it('drops an empty side and a side with only invalid values', () => {
    const ctx = context();
    const resolved = resolveStyleLayer(
      { border: { top: {}, bottom: { width: Number.NaN, color: { token: 'missing' } } } },
      ctx,
      '/n',
    );
    expect(resolved.border).toBeUndefined();
    expect(codes(ctx)).toContain('UNKNOWN_TOKEN');
  });

  it('rejects a hostile color value with a diagnostic and no side', () => {
    const ctx = context();
    const hostile = { border: { start: { color: 'red;background:url(x)' } } } satisfies Style;
    const resolved = resolveStyleLayer(hostile, ctx, '/n');
    expect(resolved.border).toBeUndefined();
    expect(codes(ctx)).toContain('INVALID_STYLE_VALUE');
  });

  it('merges sides field by field and lets the overlay win', () => {
    const merged = mergeResolved(
      { border: { width: 0.3, top: { width: 1, color: '#111111' }, end: { width: 2 } } },
      { border: { top: { color: '#222222' }, bottom: { width: 3 } } },
    );
    expect(merged.border).toEqual({
      width: 0.3,
      top: { width: 1, color: '#222222' },
      end: { width: 2 },
      bottom: { width: 3 },
    });
  });

  it('honors locks on a single side and on the whole border', () => {
    const sideLocked = context({}, ['style.border.top']);
    const one = resolveStyleLayer(
      { border: { top: { width: 1 }, bottom: { width: 1 } } },
      sideLocked,
      '/n',
    );
    expect(one.border).toEqual({ bottom: { width: 1 } });
    expect(codes(sideLocked)).toEqual(['LOCKED_PROPERTY']);
    const allLocked = context({}, ['style.border']);
    expect(
      resolveStyleLayer({ border: { top: { width: 1 } } }, allLocked, '/n').border,
    ).toBeUndefined();
    expect(codes(allLocked)).toEqual(['LOCKED_PROPERTY']);
  });
});
