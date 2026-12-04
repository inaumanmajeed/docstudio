import { describe, expect, it } from 'vitest';
import { createFormatterRegistry } from '../registry/formatters.js';
import { validateTemplate } from '../validation/template.js';
import { resolveConfig } from './cascade.js';

const withLocale = (locale: string): unknown => ({
  schemaVersion: '1.0.0',
  config: { locale },
  body: [{ id: 't', type: 'text', content: ['x'] }],
});

describe('locale with Unicode extensions', () => {
  it('accepts a numbering system extension in a template', () => {
    for (const locale of [
      'ar-u-nu-arab',
      'ur-u-nu-arabext',
      'ar-SA-u-nu-latn',
      'en-US-u-ca-gregory',
    ]) {
      const result = validateTemplate(withLocale(locale));
      expect(result.valid, locale).toBe(true);
    }
  });

  it('still rejects text that is not shaped like a language tag', () => {
    for (const locale of [
      'not a locale',
      'en-',
      '-en',
      'e',
      'en--US',
      'en_US',
      'ar-u-nu-arab;x',
      '',
    ]) {
      expect(validateTemplate(withLocale(locale)).valid, JSON.stringify(locale)).toBe(false);
    }
  });

  it('keeps a valid extension tag as the effective locale', () => {
    const resolution = resolveConfig({ template: { config: { locale: 'ar-u-nu-arab' } } });
    expect(resolution.config.locale).toBe('ar-u-nu-arab');
    expect(resolution.diagnostics.filter((d) => d.path === '/config/locale')).toEqual([]);
  });

  it('falls back to the default with a warning for a tag the runtime cannot use', () => {
    for (const locale of ['en-u', 'xx-u-', 'en-a']) {
      const resolution = resolveConfig({ template: { config: { locale } } });
      expect(resolution.config.locale, locale).toBe('en');
      const warning = resolution.diagnostics.find((d) => d.path === '/config/locale');
      expect(warning?.severity, locale).toBe('warning');
      expect(warning?.message, locale).toContain(locale);
    }
  });

  it('applies the same check to an application locale', () => {
    const resolution = resolveConfig({ application: { locale: 'en-u' } });
    expect(resolution.config.locale).toBe('en');
    expect(resolution.diagnostics.some((d) => d.path === '/application/locale')).toBe(true);
  });

  it('formats numbers with the selected numbering system', () => {
    const arabicIndic = createFormatterRegistry({ locale: 'ar-u-nu-arab' }).get('number');
    const latin = createFormatterRegistry({ locale: 'ar-u-nu-latn' }).get('number');
    if (arabicIndic === undefined || latin === undefined) throw new Error('missing formatter');
    const expectedIndic = new Intl.NumberFormat('ar-u-nu-arab', {
      maximumFractionDigits: 3,
    }).format(1234.5);
    expect(arabicIndic(1234.5, [])).toBe(expectedIndic);
    expect(arabicIndic(1234.5, [])).toMatch(/[٠-٩]/u);
    expect(latin(1234.5, [])).toMatch(/[0-9]/u);
    expect(latin(1234.5, [])).not.toMatch(/[٠-٩]/u);
  });

  it('formats Urdu numbers with extended Arabic-Indic digits', () => {
    const urdu = createFormatterRegistry({ locale: 'ur-u-nu-arabext' }).get('number');
    if (urdu === undefined) throw new Error('missing formatter');
    expect(urdu(1234.5, [])).toMatch(/[۰-۹]/u);
  });
});
