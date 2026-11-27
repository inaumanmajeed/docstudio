import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { PATTERNS } from '../template/schema.js';
import type { Expr, Style } from '../template/types.js';
import { enterSection, resolveConfig } from './cascade.js';
import { compileLocks } from './locks.js';
import {
  createStyleResolver,
  mergeResolved,
  normalizeSpacing,
  resolveColorValue,
  resolveStyleLayer,
  type StyleContext,
} from './styles.js';
import type { ApplicationConfig, TokenMap } from './types.js';

function context(
  tokens: TokenMap = {},
  locks: readonly string[] = [],
  enforceLocks = true,
): StyleContext {
  return { tokens, locks: compileLocks(locks).locks, enforceLocks, diagnostics: [] };
}

const codes = (ctx: StyleContext): string[] => ctx.diagnostics.map((d) => d.code);

describe('style layers and tokens', () => {
  it('copies literal values and resolves token references', () => {
    const ctx = context({ size: 14, brand: '#112233', family: 'Noto Naskh Arabic' });
    const resolved = resolveStyleLayer(
      {
        fontSize: { token: 'size' },
        color: { token: 'brand' },
        background: '#ffffff',
        fontFamily: { token: 'family' },
        fontWeight: 'bold',
        textAlign: 'center',
        lineHeight: 1.6,
        opacity: 0.5,
        direction: 'rtl',
        border: { width: 1, color: { token: 'brand' }, style: 'solid', radius: 2 },
      },
      ctx,
      '/n',
    );
    expect(resolved).toEqual({
      fontSize: 14,
      color: '#112233',
      background: '#ffffff',
      fontFamily: 'Noto Naskh Arabic',
      fontWeight: 'bold',
      textAlign: 'center',
      lineHeight: 1.6,
      opacity: 0.5,
      direction: 'rtl',
      border: { width: 1, color: '#112233', style: 'solid', radius: 2 },
    });
    expect(ctx.diagnostics).toEqual([]);
  });
  it('reports unknown tokens and drops the property', () => {
    const ctx = context({});
    expect(resolveStyleLayer({ color: { token: 'nope' } }, ctx, '/n/style')).toEqual({});
    expect(ctx.diagnostics).toEqual([
      {
        code: 'UNKNOWN_TOKEN',
        severity: 'warning',
        message: 'unknown token "nope"',
        path: '/n/style/color',
      },
    ]);
  });
  it('never reads inherited names as tokens', () => {
    const ctx = context(Object.freeze({}));
    for (const name of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
      expect(resolveStyleLayer({ color: { token: name } }, ctx, '/n')).toEqual({});
    }
    expect(codes(ctx)).toEqual([
      'UNKNOWN_TOKEN',
      'UNKNOWN_TOKEN',
      'UNKNOWN_TOKEN',
      'UNKNOWN_TOKEN',
    ]);
  });
  it('rejects token values that could carry style injection', () => {
    const hostile = [
      'red; background:url(x)',
      'url(javascript:alert(1))',
      'expression(alert(1))',
      '#12',
      '} body { display:none',
      'red"',
      "red'",
      '<script>',
      'a/b',
      '',
    ];
    for (const value of hostile) {
      const ctx = context({ t: value });
      expect(
        resolveStyleLayer(
          { color: { token: 't' }, background: { token: 't' }, border: { color: { token: 't' } } },
          ctx,
          '/n',
        ),
      ).toEqual({});
      expect(codes(ctx).every((c) => c === 'INVALID_STYLE_VALUE')).toBe(true);
    }
    for (const value of ['Arial; } a { x:y', 'url(x)', 'a"b', 'f{', 'x\\y']) {
      const ctx = context({ t: value });
      expect(resolveStyleLayer({ fontFamily: { token: 't' } }, ctx, '/n')).toEqual({});
      expect(codes(ctx)).toEqual(['INVALID_STYLE_VALUE']);
    }
    for (const value of ['big', 0, 5000, Number.NaN, '12']) {
      const ctx = context({ t: value });
      expect(resolveStyleLayer({ fontSize: { token: 't' } }, ctx, '/n')).toEqual({});
      expect(codes(ctx)).toEqual(['INVALID_STYLE_VALUE']);
    }
  });
  it('re-validates literal values too', () => {
    const ctx = context();
    expect(
      resolveStyleLayer({ color: 'red; x:y', fontFamily: 'a;b', fontSize: 0 }, ctx, '/n'),
    ).toEqual({});
    expect(codes(ctx)).toEqual([
      'INVALID_STYLE_VALUE',
      'INVALID_STYLE_VALUE',
      'INVALID_STYLE_VALUE',
    ]);
  });
  it('resolves a colour for node properties', () => {
    const ctx = context({ c: '#abcdef' });
    expect(resolveColorValue({ token: 'c' }, ctx, '/n/color')).toBe('#abcdef');
    expect(resolveColorValue('blue', ctx, '/n/color')).toBe('blue');
    expect(resolveColorValue({ token: 'missing' }, ctx, '/n/color')).toBeUndefined();
  });
  it('normalizes spacing to four values', () => {
    expect(normalizeSpacing(3)).toEqual([3, 3, 3, 3]);
    expect(normalizeSpacing([1])).toEqual([1, 1, 1, 1]);
    expect(normalizeSpacing([1, 2])).toEqual([1, 2, 1, 2]);
    expect(normalizeSpacing([1, 2, 3])).toEqual([1, 2, 3, 2]);
    expect(normalizeSpacing([1, 2, 3, 4])).toEqual([1, 2, 3, 4]);
    expect(normalizeSpacing([])).toBeUndefined();
    expect(normalizeSpacing([1, 2, 3, 4, 5])).toBeUndefined();
    expect(normalizeSpacing([1, Number.NaN])).toBeUndefined();
    expect(normalizeSpacing(Number.POSITIVE_INFINITY)).toBeUndefined();
    const ctx = context();
    expect(
      resolveStyleLayer({ padding: [1, 2, 3, 4, 5], margin: [Number.NaN] }, ctx, '/n'),
    ).toEqual({});
    expect(codes(ctx)).toEqual(['INVALID_STYLE_VALUE', 'INVALID_STYLE_VALUE']);
  });
  it('merges borders property by property', () => {
    const merged = mergeResolved(
      { color: '#000000', border: { width: 1, color: '#111111' } },
      { border: { width: 2 }, fontSize: 9 },
    );
    expect(merged).toEqual({
      color: '#000000',
      fontSize: 9,
      border: { width: 2, color: '#111111' },
    });
  });
  it('keeps resolved colour and font strings inside the safe patterns for any token string', () => {
    const color = new RegExp(PATTERNS.color);
    const font = new RegExp(PATTERNS.fontFamily);
    fc.assert(
      fc.property(fc.oneof(fc.string({ maxLength: 40 }), fc.double({ noNaN: true })), (value) => {
        const ctx = context({ t: value });
        const resolved = resolveStyleLayer(
          {
            color: { token: 't' },
            background: { token: 't' },
            fontFamily: { token: 't' },
            border: { color: { token: 't' } },
          },
          ctx,
          '/n',
        );
        for (const found of [resolved.color, resolved.background, resolved.border?.color]) {
          if (found !== undefined) expect(color.test(found)).toBe(true);
        }
        if (resolved.fontFamily !== undefined) expect(font.test(resolved.fontFamily)).toBe(true);
      }),
      { numRuns: 2000 },
    );
  });
});

describe('locks inside style layers', () => {
  it('ignores locked properties in a layer and reports each at its pointer', () => {
    const ctx = context({}, ['style.fontFamily', 'style.border.width']);
    const resolved = resolveStyleLayer(
      { fontFamily: 'Arial', fontSize: 12, border: { width: 3, color: '#000000' } },
      ctx,
      '/body/0/style',
    );
    expect(resolved).toEqual({ fontSize: 12, border: { color: '#000000' } });
    expect(ctx.diagnostics.map((d) => [d.code, d.path])).toEqual([
      ['LOCKED_PROPERTY', '/body/0/style/fontFamily'],
      ['LOCKED_PROPERTY', '/body/0/style/border/width'],
    ]);
  });
  it('does not enforce locks when the layer belongs to the application tier', () => {
    const ctx = context({}, ['style.fontFamily'], false);
    expect(resolveStyleLayer({ fontFamily: 'Arial' }, ctx, '/n')).toEqual({ fontFamily: 'Arial' });
    expect(ctx.diagnostics).toEqual([]);
  });
});

describe('the style resolver', () => {
  const application: ApplicationConfig = {
    tokens: { brand: '#112233' },
    style: { fontSize: 11 },
    styles: { heading: { fontSize: 20, fontWeight: 'bold', color: { token: 'brand' } } },
  };
  const never = (): boolean => false;

  it('layers base, named style, node style and matching conditional styles in order', () => {
    const { scope } = resolveConfig({
      application,
      template: { styles: { note: { fontStyle: 'italic', fontSize: 9 } } },
    });
    const resolver = createStyleResolver(scope);
    const asked: string[] = [];
    const evaluate = (_condition: Expr, pointer: string): boolean => {
      asked.push(pointer);
      return pointer.includes('/styleWhen/1/') || pointer.includes('/styleWhen/2/');
    };
    const result = resolver.resolve(
      {
        styleRef: 'heading',
        style: { fontSize: 15, color: '#999999' },
        styleWhen: [
          { when: true, style: { fontSize: 100 } },
          { when: true, style: { fontSize: 16 } },
          { when: true, style: { color: '#abcdef' } },
        ],
      },
      '/body/0',
      evaluate,
    );
    expect(asked).toEqual([
      '/body/0/styleWhen/0/when',
      '/body/0/styleWhen/1/when',
      '/body/0/styleWhen/2/when',
    ]);
    expect(result.style.fontSize).toBe(16);
    expect(result.style.color).toBe('#abcdef');
    expect(result.style.fontWeight).toBe('bold');
    expect(result.style.fontFamily).toBe('Noto Sans');
    expect(result.diagnostics).toEqual([]);
  });
  it('resolves a named style through tokens and caches it', () => {
    const { scope } = resolveConfig({ application });
    const resolver = createStyleResolver(scope);
    const first = resolver.resolve({ styleRef: 'heading' }, '/a', never);
    expect(first.style.color).toBe('#112233');
    expect(first.style.fontSize).toBe(20);
    const second = resolver.resolve({ styleRef: 'heading' }, '/b', never);
    expect(second.style).toBe(first.style);
  });
  it('reports diagnostics of a shared named style only once', () => {
    const { scope } = resolveConfig({
      application: { locks: ['style.fontFamily'] },
      template: { styles: { bad: { fontFamily: 'Arial', fontSize: 5 } } },
    });
    const resolver = createStyleResolver(scope);
    const first = resolver.resolve({ styleRef: 'bad' }, '/a', never);
    const second = resolver.resolve({ styleRef: 'bad' }, '/b', never);
    const third = resolver.resolve({ styleRef: 'bad', style: { fontSize: 6 } }, '/c', never);
    expect(first.diagnostics.map((d) => d.path)).toEqual(['/styles/bad/fontFamily']);
    expect(second.diagnostics).toEqual([]);
    expect(third.diagnostics).toEqual([]);
    expect(third.style.fontSize).toBe(6);
  });
  it('reports an unknown named style at the styleRef pointer', () => {
    const { scope } = resolveConfig({ application });
    const result = createStyleResolver(scope).resolve({ styleRef: 'missing' }, '/body/1', never);
    expect(result.style).toBe(scope.style);
    expect(result.diagnostics).toEqual([
      {
        code: 'UNKNOWN_STYLE',
        severity: 'warning',
        message: 'unknown named style "missing"',
        path: '/body/1/styleRef',
      },
    ]);
  });
  it('cannot reach inherited names as named styles', () => {
    const { scope } = resolveConfig({ application });
    for (const name of ['toString', 'constructor', '__proto__']) {
      expect(
        createStyleResolver(scope).resolve({ styleRef: name }, '/n', never).diagnostics[0]?.code,
      ).toBe('UNKNOWN_STYLE');
    }
  });
  it('caches per node object when there are no conditions and re-evaluates conditional nodes', () => {
    const { scope } = resolveConfig({ application });
    const resolver = createStyleResolver(scope);
    const plain = { style: { fontSize: 13 } satisfies Style };
    const firstPlain = resolver.resolve(plain, '/p', never);
    const secondPlain = resolver.resolve(plain, '/p', never);
    expect(secondPlain.style).toBe(firstPlain.style);
    expect(secondPlain.diagnostics).toEqual([]);
    let flag = false;
    const when: Expr = true;
    const conditional = { styleWhen: [{ when, style: { fontSize: 30 } }] };
    const off = resolver.resolve(conditional, '/c', () => flag);
    flag = true;
    const on = resolver.resolve(conditional, '/c', () => flag);
    expect(off.style.fontSize).toBe(11);
    expect(on.style.fontSize).toBe(30);
  });
  it('returns the scope style itself for an unstyled node', () => {
    const { scope } = resolveConfig({ application });
    expect(createStyleResolver(scope).resolve({}, '/n', never).style).toBe(scope.style);
  });
  it('enforces locks on node, named and conditional layers but not on application styles', () => {
    const { scope } = resolveConfig({
      application: {
        ...application,
        locks: ['style.fontFamily', 'style.color'],
        styles: { corp: { fontFamily: 'Amiri', color: '#010101' } },
      },
      template: { styles: { mine: { fontFamily: 'Arial', fontSize: 14 } } },
    });
    const resolver = createStyleResolver(scope);
    const corp = resolver.resolve({ styleRef: 'corp' }, '/a', never);
    expect(corp.style.fontFamily).toBe('Amiri');
    expect(corp.diagnostics).toEqual([]);
    const mine = resolver.resolve(
      {
        styleRef: 'mine',
        style: { color: '#ff0000' },
        styleWhen: [{ when: true, style: { fontFamily: 'Courier' } }],
      },
      '/b',
      () => true,
    );
    expect(mine.style.fontFamily).toBe('Noto Sans');
    expect(mine.style.color).toBe('#000000');
    expect(mine.style.fontSize).toBe(14);
    expect(mine.diagnostics.map((d) => [d.code, d.path]).sort()).toEqual([
      ['LOCKED_PROPERTY', '/b/style/color'],
      ['LOCKED_PROPERTY', '/b/styleWhen/0/style/fontFamily'],
      ['LOCKED_PROPERTY', '/styles/mine/fontFamily'],
    ]);
  });
});

describe('section scopes', () => {
  const base = resolveConfig({
    application: {
      tokens: { brand: '#112233', fixed: '#000000' },
      style: { color: { token: 'brand' } },
      locks: ['tokens.fixed'],
    },
  }).scope;
  it('returns the same scope when there is no section configuration', () => {
    expect(enterSection(base, undefined, '/s').scope).toBe(base);
  });
  it('overrides tokens, style and direction for the subtree', () => {
    const { scope, diagnostics } = enterSection(
      base,
      {
        direction: 'rtl',
        tokens: { brand: '#ff0000' },
        style: { fontSize: 7, color: { token: 'brand' } },
      },
      '/body/2/config',
    );
    expect(diagnostics).toEqual([]);
    expect(scope.tokens['brand']).toBe('#ff0000');
    expect(scope.style.color).toBe('#ff0000');
    expect(scope.style.fontSize).toBe(7);
    expect(scope.style.direction).toBe('rtl');
    expect(base.style.color).toBe('#112233');
    expect(base.tokens['brand']).toBe('#112233');
    expect(Object.getPrototypeOf(scope.tokens)).toBeNull();
  });
  it('nests', () => {
    const outer = enterSection(base, { style: { fontSize: 7 } }, '/a').scope;
    const inner = enterSection(
      outer,
      { tokens: { brand: '#00ff00' }, style: { color: { token: 'brand' } } },
      '/b',
    ).scope;
    expect(inner.style.fontSize).toBe(7);
    expect(inner.style.color).toBe('#00ff00');
    expect(outer.style.color).toBe('#112233');
  });
  it('enforces locks on section tokens, style and direction', () => {
    const locked = resolveConfig({
      application: {
        tokens: { fixed: '#000000' },
        locks: ['tokens.fixed', 'style.fontFamily', 'page.direction'],
      },
    }).scope;
    const { scope, diagnostics } = enterSection(
      locked,
      {
        direction: 'rtl',
        tokens: { fixed: '#ffffff', free: 'x' },
        style: { fontFamily: 'Arial', fontSize: 9 },
      },
      '/body/0/config',
    );
    expect(scope.tokens['fixed']).toBe('#000000');
    expect(scope.tokens['free']).toBe('x');
    expect(scope.style.fontFamily).toBe('Noto Sans');
    expect(scope.style.fontSize).toBe(9);
    expect(scope.style.direction).toBe('ltr');
    expect(diagnostics.map((d): [string, string] => [d.code, d.path]).sort()).toEqual([
      ['LOCKED_PROPERTY', '/body/0/config/direction'],
      ['LOCKED_PROPERTY', '/body/0/config/style/fontFamily'],
      ['LOCKED_PROPERTY', '/body/0/config/tokens/fixed'],
    ]);
  });
  it('reports bad token values inside a section', () => {
    const { diagnostics } = enterSection(
      base,
      { tokens: { bad: 'red; x:y' }, style: { color: { token: 'bad' } } },
      '/s',
    );
    expect(diagnostics.map((d) => d.code)).toEqual(['INVALID_STYLE_VALUE']);
  });
});
