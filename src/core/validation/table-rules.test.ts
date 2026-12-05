import { describe, expect, it } from 'vitest';
import { validateTemplate } from './template.js';

const tableWith = (rules: unknown, version = '1.1.0'): unknown => ({
  schemaVersion: version,
  body: [
    {
      id: 'tb',
      type: 'table',
      columns: [{ id: 'a', header: 'A' }],
      rules,
    },
  ],
});

describe('table rules in the template schema', () => {
  it('accepts every rule kind on schema 1.1.0 and on documents that declare 1.0.0', () => {
    const rules = {
      rows: { width: 0.2, color: '#cccccc' },
      columns: { width: 0.2, style: 'dotted' },
      outer: { width: 0.5, color: { token: 'brand' }, style: 'solid' },
      header: { width: 0.4 },
      footer: { style: 'dashed' },
    };
    expect(validateTemplate(tableWith(rules)).valid).toBe(true);
    expect(validateTemplate(tableWith(rules, '1.0.0')).valid).toBe(true);
    expect(validateTemplate(tableWith({})).valid).toBe(true);
  });

  it.each([
    ['an unknown rule', { all: { width: 1 } }],
    ['an unknown key in a rule', { rows: { radius: 2 } }],
    ['a negative width', { rows: { width: -0.1 } }],
    ['a width above the limit', { outer: { width: 101 } }],
    ['a malformed color', { columns: { color: 'red;x' } }],
    ['an unknown line style', { header: { style: 'double' } }],
    ['a rule that is not an object', { rows: 'solid' }],
    ['rules that are an array', [{ width: 1 }]],
    ['rules that are a string', 'rows'],
  ])('rejects %s', (_name, rules) => {
    expect(validateTemplate(tableWith(rules)).valid).toBe(false);
    expect(validateTemplate(tableWith(rules, '1.0.0')).valid).toBe(false);
  });

  it('reports the pointer of the rejected rule', () => {
    const result = validateTemplate(tableWith({ rows: { width: -1 } }));
    expect(result.diagnostics.some((d) => d.path.startsWith('/body/0/rules/rows'))).toBe(true);
  });

  it('does not accept rules on other node types', () => {
    const result = validateTemplate({
      schemaVersion: '1.1.0',
      body: [{ id: 'a', type: 'text', content: ['x'], rules: { rows: { width: 1 } } }],
    });
    expect(result.valid).toBe(false);
  });
});
