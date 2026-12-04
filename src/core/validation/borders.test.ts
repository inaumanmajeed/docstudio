import { describe, expect, it } from 'vitest';
import { validateTemplate } from './template.js';

const withStyle = (style: unknown, version = '1.1.0'): unknown => ({
  schemaVersion: version,
  body: [{ id: 'a', type: 'text', content: ['x'], style }],
});

describe('border sides in the template schema', () => {
  it('accepts a border with sides on schema 1.1.0 and on documents that declare 1.0.0', () => {
    const border = {
      width: 0.3,
      color: '#000000',
      top: { width: 1, color: '#ff0000', style: 'dashed' },
      end: { style: 'none' },
      bottom: { width: 0.5 },
      start: { color: { token: 'brand' } },
    };
    expect(validateTemplate(withStyle({ border })).valid).toBe(true);
    expect(validateTemplate(withStyle({ border }, '1.0.0')).valid).toBe(true);
  });

  it('keeps accepting the borders that 1.0.0 documents already use', () => {
    const result = validateTemplate(
      withStyle({ border: { width: 1, color: '#000000', style: 'solid', radius: 2 } }, '1.0.0'),
    );
    expect(result.valid).toBe(true);
  });

  it.each([
    ['an unknown side', { border: { left: { width: 1 } } }],
    ['an unknown key in a side', { border: { top: { radius: 2 } } }],
    ['a negative width', { border: { top: { width: -1 } } }],
    ['a width above the limit', { border: { bottom: { width: 101 } } }],
    ['a non numeric width', { border: { end: { width: '1mm' } } }],
    ['a malformed color', { border: { start: { color: 'red; background:url(x)' } } }],
    ['a color that is a url', { border: { top: { color: 'url(https://x.test/a)' } } }],
    ['an unknown style', { border: { top: { style: 'double' } } }],
    ['a side that is not an object', { border: { top: 'solid' } }],
    ['a side that is an array', { border: { top: [1] } }],
    ['a token without a name', { border: { top: { color: { token: '' } } } }],
  ])('rejects %s in a 1.1.0 and a 1.0.0 document', (_name, style) => {
    expect(validateTemplate(withStyle(style)).valid).toBe(false);
    expect(validateTemplate(withStyle(style, '1.0.0')).valid).toBe(false);
  });

  it('reports the exact pointer of a bad side value', () => {
    const result = validateTemplate(withStyle({ border: { bottom: { width: -2 } } }));
    expect(result.valid).toBe(false);
    expect(result.diagnostics.some((d) => d.path.startsWith('/body/0/style/border/bottom'))).toBe(
      true,
    );
  });

  it('accepts a divider line style and rejects an unknown one', () => {
    const divider = (line: unknown, version = '1.1.0'): unknown => ({
      schemaVersion: version,
      body: [{ id: 'd', type: 'divider', thickness: 0.4, color: '#999999', line }],
    });
    for (const line of ['solid', 'dashed', 'dotted']) {
      expect(validateTemplate(divider(line)).valid).toBe(true);
      expect(validateTemplate(divider(line, '1.0.0')).valid).toBe(true);
    }
    for (const line of ['none', 'double', 'groove', 1, null, '']) {
      expect(validateTemplate(divider(line)).valid).toBe(false);
    }
  });
});
