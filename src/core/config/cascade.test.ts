import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isJsonValue } from '../json-test-helpers.fixture.js';
import { styleArbitrary } from '../template.arbitrary.fixture.js';
import type { Style } from '../template/types.js';
import { ENGINE_DEFAULTS } from './defaults.js';
import { resolveConfig, type ConfigLayers } from './cascade.js';
import type { ApplicationConfig } from './types.js';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const member of Object.values(value)) deepFreeze(member);
    Object.freeze(value);
  }
  return value;
}

describe('engine defaults', () => {
  it('produces the documented defaults with no layers', () => {
    const { config, diagnostics, hash } = resolveConfig({});
    expect(diagnostics).toEqual([]);
    expect(config.page).toEqual({
      size: 'A4',
      orientation: 'portrait',
      margins: [15, 15, 15, 15],
      direction: 'ltr',
      mode: 'flow',
    });
    expect(config.locale).toBe('en');
    expect(config.missingData).toBe('placeholder');
    expect(config.theme).toBeUndefined();
    expect(config.tokens).toEqual({});
    expect(config.style).toEqual({
      fontFamily: 'Noto Sans',
      fontSize: 10,
      lineHeight: 1.4,
      color: '#000000',
      textAlign: 'start',
      fontWeight: 'normal',
      fontStyle: 'normal',
      direction: 'ltr',
    });
    expect(hash).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(ENGINE_DEFAULTS.page.size).toBe('A4');
  });
});

describe('precedence: engine, application, theme, template', () => {
  const application: ApplicationConfig = {
    page: {
      size: 'A5',
      orientation: 'landscape',
      margins: [10, 20],
      direction: 'rtl',
      mode: 'fixed',
      background: '#eeeeee',
    },
    locale: 'ar',
    missingData: 'error',
    tokens: { brand: '#111111', gap: 4, accent: '#222222' },
    theme: 'dark',
    themes: {
      dark: { tokens: { brand: '#000001', surface: '#333333' } },
      light: { tokens: { brand: '#fffffe' } },
    },
    style: { fontFamily: 'Amiri', fontSize: 12 },
    styles: { heading: { fontSize: 18 }, note: { fontStyle: 'italic' } },
  };
  it('applies the application layer over the engine defaults', () => {
    const { config } = resolveConfig({ application });
    expect(config.page).toEqual({
      size: 'A5',
      orientation: 'landscape',
      margins: [10, 20, 10, 20],
      direction: 'rtl',
      mode: 'fixed',
      background: '#eeeeee',
    });
    expect(config.locale).toBe('ar');
    expect(config.missingData).toBe('error');
    expect(config.theme).toBe('dark');
    expect(config.style.fontFamily).toBe('Amiri');
    expect(config.style.fontSize).toBe(12);
    expect(config.style.lineHeight).toBe(1.4);
    expect(config.style.direction).toBe('rtl');
    expect(Object.keys(config.styles)).toEqual(['heading', 'note']);
  });
  it('layers tokens as application, then theme, then template', () => {
    const { config } = resolveConfig({
      application,
      template: { config: { tokens: { accent: '#444444', extra: 'x' } } },
    });
    expect(config.tokens).toEqual({
      brand: '#000001',
      gap: 4,
      accent: '#444444',
      surface: '#333333',
      extra: 'x',
    });
  });
  it('lets the template pick another theme', () => {
    const { config } = resolveConfig({ application, template: { config: { theme: 'light' } } });
    expect(config.theme).toBe('light');
    expect(config.tokens['brand']).toBe('#fffffe');
    expect(config.tokens['surface']).toBeUndefined();
  });
  it('lets the template override every page, locale and missing-data setting', () => {
    const { config, diagnostics } = resolveConfig({
      application,
      template: {
        config: {
          page: {
            size: 'Letter',
            orientation: 'portrait',
            margins: 5,
            direction: 'ltr',
            mode: 'flow',
            background: '#ffffff',
          },
          locale: 'en',
          missingData: 'blank',
        },
      },
    });
    expect(diagnostics).toEqual([]);
    expect(config.page).toEqual({
      size: 'Letter',
      orientation: 'portrait',
      margins: [5, 5, 5, 5],
      direction: 'ltr',
      mode: 'flow',
      background: '#ffffff',
    });
    expect(config.locale).toBe('en');
    expect(config.missingData).toBe('blank');
    expect(config.style.direction).toBe('ltr');
  });
  it('merges named styles with the template winning on a clash', () => {
    const { config, scope } = resolveConfig({
      application,
      template: { styles: { heading: { fontSize: 24 }, extra: { fontWeight: 'bold' } } },
    });
    expect(Object.keys(config.styles).sort()).toEqual(['extra', 'heading', 'note']);
    expect(config.styles['heading']).toEqual({ fontSize: 24 });
    expect(scope.styles['heading']?.enforceLocks).toBe(true);
    expect(scope.styles['note']?.enforceLocks).toBe(false);
  });
  it('reports an unknown theme and continues', () => {
    const result = resolveConfig({ application, template: { config: { theme: 'nope' } } });
    expect(result.diagnostics).toEqual([
      {
        code: 'UNKNOWN_THEME',
        severity: 'warning',
        message: 'unknown theme "nope"',
        path: '/config/theme',
      },
    ]);
    expect(result.config.tokens['brand']).toBe('#111111');
    const fromApplication = resolveConfig({ application: { theme: 'ghost' } });
    expect(fromApplication.diagnostics[0]?.path).toBe('/application/theme');
  });
  it('resolves a token background and reports a bad one', () => {
    const good = resolveConfig({
      application: { tokens: { paper: '#fafafa' }, page: { background: { token: 'paper' } } },
    });
    expect(good.config.page.background).toBe('#fafafa');
    const bad = resolveConfig({
      application: {
        tokens: { paper: 'red; background:url(x)' },
        page: { background: { token: 'paper' } },
      },
    });
    expect(bad.config.page.background).toBeUndefined();
    expect(bad.diagnostics.map((d) => d.code)).toEqual(['INVALID_STYLE_VALUE']);
  });
});

describe('locks', () => {
  const application: ApplicationConfig = {
    page: { size: 'A4', margins: 20 },
    locale: 'en',
    missingData: 'error',
    theme: 'brand',
    tokens: { primary: '#123456' },
    themes: {
      brand: { tokens: { secondary: '#654321' } },
      other: { tokens: { secondary: '#000000' } },
    },
    styles: { title: { fontSize: 20 } },
    locks: ['page.size', 'locale', 'missingData', 'theme', 'tokens.primary', 'styles.title'],
  };
  const template: ConfigLayers['template'] = {
    config: {
      page: { size: 'A3', margins: 5 },
      locale: 'ar',
      missingData: 'blank',
      theme: 'other',
      tokens: { primary: '#ffffff', free: 'ok' },
    },
    styles: { title: { fontSize: 99 }, mine: { fontSize: 8 } },
  };
  it('ignores overrides of locked values and reports each at its pointer', () => {
    const { config, diagnostics } = resolveConfig({ application, template });
    expect(config.page.size).toBe('A4');
    expect(config.page.margins).toEqual([5, 5, 5, 5]);
    expect(config.locale).toBe('en');
    expect(config.missingData).toBe('error');
    expect(config.theme).toBe('brand');
    expect(config.tokens['primary']).toBe('#123456');
    expect(config.tokens['secondary']).toBe('#654321');
    expect(config.tokens['free']).toBe('ok');
    expect(config.styles['title']).toEqual({ fontSize: 20 });
    expect(config.styles['mine']).toEqual({ fontSize: 8 });
    expect(
      diagnostics
        .filter((d) => d.code === 'LOCKED_PROPERTY')
        .map((d) => d.path)
        .sort(),
    ).toEqual([
      '/config/locale',
      '/config/missingData',
      '/config/page/size',
      '/config/theme',
      '/config/tokens/primary',
      '/styles/title',
    ]);
    expect(diagnostics.every((d) => d.severity === 'warning')).toBe(true);
  });
  it('uses the engine default when the locked value was never set by the application', () => {
    const { config } = resolveConfig({
      application: { locks: ['page.orientation', 'locale'] },
      template: { config: { page: { orientation: 'landscape' }, locale: 'ur' } },
    });
    expect(config.page.orientation).toBe('portrait');
    expect(config.locale).toBe('en');
  });
  it('locks whole groups and wildcards', () => {
    const { config } = resolveConfig({
      application: { tokens: { a: '1', b: '2' }, locks: ['page', 'tokens.*'] },
      template: { config: { page: { size: 'A3', direction: 'rtl' }, tokens: { a: 'x', c: 'y' } } },
    });
    expect(config.page.size).toBe('A4');
    expect(config.page.direction).toBe('ltr');
    expect(config.tokens).toEqual({ a: '1', b: '2' });
  });
  it('reports invalid lock patterns with application pointers', () => {
    const { diagnostics } = resolveConfig({ application: { locks: ['page..x', 'page.size'] } });
    expect(diagnostics).toEqual([
      {
        code: 'INVALID_LOCK',
        severity: 'error',
        message: 'invalid lock pattern "page..x"',
        path: '/application/locks/0',
      },
    ]);
  });
});

describe('purity, determinism and hostile keys', () => {
  it('does not mutate deeply frozen inputs and returns frozen results', () => {
    const application = deepFreeze<ApplicationConfig>({
      tokens: { a: '1' },
      themes: { t: { tokens: { b: '2' } } },
      theme: 't',
      styles: { s: { fontSize: 11 } },
      style: { color: '#010101' },
      locks: ['tokens.a'],
    });
    const template = deepFreeze<NonNullable<ConfigLayers['template']>>({
      config: { tokens: { a: '9', c: '3' } },
      styles: { u: { padding: [1, 2] } },
    });
    const result = resolveConfig({ application, template });
    expect(Object.isFrozen(result.config)).toBe(true);
    expect(Object.isFrozen(result.config.tokens)).toBe(true);
    expect(Object.isFrozen(result.config.page)).toBe(true);
    expect(Object.isFrozen(result.config.page.margins)).toBe(true);
    expect(Object.isFrozen(result.config.style)).toBe(true);
    expect(Object.isFrozen(result.scope)).toBe(true);
  });
  it('gives the same hash for the same input and a different hash when anything effective changes', () => {
    const base: ConfigLayers = {
      application: { tokens: { a: '1' } },
      template: { config: { locale: 'ar' } },
    };
    const first = resolveConfig(base).hash;
    expect(resolveConfig(base).hash).toBe(first);
    expect(resolveConfig({ ...base, template: { config: { locale: 'ur' } } }).hash).not.toBe(first);
    expect(
      resolveConfig({ application: { tokens: { a: '2' } }, template: base.template }).hash,
    ).not.toBe(first);
    expect(
      resolveConfig({
        application: { tokens: { a: '1' }, styles: { x: { fontSize: 5 } } },
        template: base.template,
      }).hash,
    ).not.toBe(first);
  });
  it('ignores the insertion order of tokens in the hash', () => {
    const a = resolveConfig({ application: { tokens: { x: '1', y: '2' } } }).hash;
    const b = resolveConfig({ application: { tokens: { y: '2', x: '1' } } }).hash;
    expect(a).toBe(b);
  });
  it('treats an own __proto__ key in tokens and styles as an ordinary key', () => {
    const tokens: Record<string, string> = { brand: '#123456' };
    Object.defineProperty(tokens, '__proto__', {
      value: '#abcdef',
      enumerable: true,
      writable: true,
      configurable: true,
    });
    const styles: Record<string, Style> = {};
    Object.defineProperty(styles, '__proto__', {
      value: { fontSize: 9 },
      enumerable: true,
      writable: true,
      configurable: true,
    });
    const result = resolveConfig({ application: { tokens }, template: { styles } });
    expect(Object.hasOwn(result.config.tokens, '__proto__')).toBe(true);
    expect(Object.hasOwn(result.config.styles, '__proto__')).toBe(true);
    expect(Object.getPrototypeOf(result.config.tokens)).toBeNull();
    expect(Object.keys(Object.prototype)).toEqual([]);
    expect(Reflect.has({}, 'fontSize')).toBe(false);
    expect(result.hash).toMatch(/^sha256:/);
  });
});

const tokenValue = fc.oneof(fc.string({ maxLength: 20 }), fc.double({ noNaN: true }));

describe('properties', () => {
  it('never throws and is deterministic for generated layers', () => {
    const generated = fc.record({
      tokens: fc.dictionary(fc.stringMatching(/^[A-Za-z0-9_.-]{1,8}$/), tokenValue, { maxKeys: 4 }),
      style: styleArbitrary,
      styles: fc.dictionary(fc.stringMatching(/^[a-z]{1,6}$/), styleArbitrary, { maxKeys: 3 }),
      locks: fc.array(
        fc.constantFrom(
          'page',
          'page.size',
          'locale',
          'tokens.*',
          'styles.*',
          'style.fontFamily',
          'missingData',
          'theme',
        ),
        { maxLength: 4 },
      ),
    });
    fc.assert(
      fc.property(generated, generated, (a, t) => {
        const finiteTokens = (
          m: Record<string, string | number>,
        ): Record<string, string | number> =>
          Object.fromEntries(
            Object.entries(m).map(([k, v]) => [
              k,
              typeof v === 'number' && !Number.isFinite(v) ? 0 : v,
            ]),
          );
        const layers: ConfigLayers = {
          application: {
            tokens: finiteTokens(a.tokens),
            style: a.style,
            styles: a.styles,
            locks: a.locks,
          },
          template: { config: { tokens: finiteTokens(t.tokens) }, styles: t.styles },
        };
        const first = resolveConfig(layers);
        const second = resolveConfig(layers);
        expect(second.hash).toBe(first.hash);
        expect(isJsonValue(JSON.parse(JSON.stringify(first.config)))).toBe(true);
      }),
      { numRuns: 300 },
    );
  });
  it('locked paths always keep the application or default value', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('A3', 'Letter', 'Legal'),
        fc.constantFrom('ar', 'ur', 'fr'),
        fc.constantFrom('blank', 'warn'),
        fc.dictionary(fc.stringMatching(/^[a-z]{1,5}$/), fc.string({ maxLength: 6 }), {
          maxKeys: 4,
        }),
        (size, locale, missing, tokens) => {
          const application: ApplicationConfig = {
            page: { size: 'A5' },
            tokens: { fixed: '#111111' },
            locks: ['page.size', 'locale', 'missingData', 'tokens.*'],
          };
          const bare = resolveConfig({ application }).config;
          const overridden = resolveConfig({
            application,
            template: { config: { page: { size }, locale, missingData: missing, tokens } },
          }).config;
          expect(overridden.page.size).toBe(bare.page.size);
          expect(overridden.locale).toBe(bare.locale);
          expect(overridden.missingData).toBe(bare.missingData);
          expect(overridden.tokens).toEqual(bare.tokens);
        },
      ),
      { numRuns: 200 },
    );
  });
});
