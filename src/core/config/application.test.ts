import { describe, expect, it } from 'vitest';
import { normalizeLimits } from '../limits.js';
import {
  APPLICATION_CONFIG_SCHEMA,
  isApplicationConfig,
  validateApplicationConfig,
} from './application.js';

const valid = {
  page: {
    size: 'A4',
    orientation: 'landscape',
    margins: [10, 15],
    direction: 'rtl',
    mode: 'flow',
    background: '#ffffff',
  },
  locale: 'ar-SA',
  missingData: 'warn',
  theme: 'dark',
  tokens: { brand: '#112233', gap: 4 },
  themes: { dark: { tokens: { brand: '#000000' } } },
  style: { fontFamily: 'Noto Sans Arabic', fontSize: 11 },
  styles: { heading: { fontSize: 18 } },
  locks: ['page.size', 'tokens.*', 'style.fontFamily'],
};

describe('application configuration validation', () => {
  it('accepts a complete configuration and an empty one', () => {
    expect(validateApplicationConfig(valid)).toEqual({ valid: true, diagnostics: [] });
    expect(validateApplicationConfig({}).valid).toBe(true);
    expect(isApplicationConfig(valid)).toBe(true);
  });
  it('rejects unknown properties, bad enumerations and malformed lock patterns', () => {
    for (const bad of [
      { ...valid, unknown: 1 },
      { ...valid, missingData: 'sometimes' },
      { ...valid, locks: ['page..size'] },
      { ...valid, locks: [5] },
      { ...valid, locks: Array.from({ length: 257 }, () => 'page') },
      { ...valid, themes: { dark: {} } },
      { ...valid, themes: { dark: { tokens: { a: [] } } } },
      { ...valid, style: { color: 'url(x)' } },
      { ...valid, styles: { x: { fontFamily: 'a;b' } } },
      { ...valid, page: { size: 'B7' } },
      { ...valid, locale: 'not a locale' },
    ]) {
      const result = validateApplicationConfig(bad);
      expect(result.valid, JSON.stringify(bad)).toBe(false);
      expect(result.diagnostics[0]?.code).toBe('SCHEMA_VIOLATION');
      expect(isApplicationConfig(bad)).toBe(false);
    }
  });
  it('reports pointers into the configuration', () => {
    const result = validateApplicationConfig({ ...valid, themes: { dark: { tokens: { a: [] } } } });
    expect(result.diagnostics.some((d) => d.path.startsWith('/themes/dark/tokens'))).toBe(true);
  });
  it('rejects non-objects, non-JSON values and oversized input without throwing', () => {
    for (const bad of [null, 1, 'x', [], undefined, () => 1, { tokens: { a: 10n } }]) {
      expect(validateApplicationConfig(bad).valid).toBe(false);
    }
    const { limits } = normalizeLimits({ maxJsonDepth: 2 });
    expect(
      validateApplicationConfig({ themes: { a: { tokens: {} } } }, { limits }).diagnostics[0]?.code,
    ).toBe('LIMIT_EXCEEDED');
  });
  it('is closed and shares the template style definitions', () => {
    expect(APPLICATION_CONFIG_SCHEMA['additionalProperties']).toBe(false);
    expect(JSON.stringify(APPLICATION_CONFIG_SCHEMA)).not.toMatch(
      /"(oneOf|\$dynamicRef|\$anchor)"/,
    );
  });
});
