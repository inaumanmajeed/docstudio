import { describe, expect, it } from 'vitest';
import { compile } from './compile.js';

const template = (rules: unknown, version = '1.1.0'): unknown => ({
  schemaVersion: version,
  config: { tokens: { brand: '#112233' } },
  body: [
    {
      id: 'tb',
      type: 'table',
      columns: [
        { id: 'a', header: 'A', cell: { path: 'a' } },
        { id: 'b', header: 'B', cell: { path: 'b' } },
      ],
      source: { path: 'rows' },
      ...(rules === undefined ? {} : { rules }),
    },
  ],
});
const data = { rows: [{ a: 1, b: 2 }] };

function rulesOf(result: ReturnType<typeof compile>): unknown {
  const node = result.tree?.body[0];
  return node?.kind === 'table' ? node.rules : undefined;
}

describe('table rules in the compiler', () => {
  it('carries the resolved rules into the tree and resolves color tokens', () => {
    const result = compile({
      template: template({
        rows: { width: 0.2, color: '#cccccc' },
        outer: { width: 0.5, color: { token: 'brand' }, style: 'solid' },
        footer: { style: 'dashed' },
      }),
      data,
    });
    expect(result.ok).toBe(true);
    expect(rulesOf(result)).toEqual({
      rows: { width: 0.2, color: '#cccccc' },
      outer: { width: 0.5, color: '#112233', style: 'solid' },
      footer: { style: 'dashed' },
    });
  });

  it('leaves a table without rules exactly as before', () => {
    const result = compile({ template: template(undefined), data });
    expect(result.tree?.body[0]).not.toHaveProperty('rules');
  });

  it('keeps an empty rules object as "ruled with no lines"', () => {
    const result = compile({ template: template({}), data });
    expect(rulesOf(result)).toEqual({});
  });

  it('reports an unknown token and drops only that value', () => {
    const result = compile({
      template: template({ rows: { width: 0.2, color: { token: 'missing' } } }),
      data,
    });
    expect(rulesOf(result)).toEqual({ rows: { width: 0.2 } });
    expect(result.diagnostics.some((d) => d.path === '/body/0/rules/rows/color')).toBe(true);
  });

  it('drops a rule whose values are all unusable', () => {
    const result = compile({
      template: template({ rows: { color: { token: 'missing' } }, columns: { width: 0.2 } }),
      data,
    });
    expect(rulesOf(result)).toEqual({ columns: { width: 0.2 } });
  });

  it('is not governed by style locks, which apply to style layers only', () => {
    const result = compile({
      template: template({ rows: { width: 0.2, color: '#cccccc' } }),
      data,
      config: { locks: ['style.border'] },
    });
    expect(rulesOf(result)).toEqual({ rows: { width: 0.2, color: '#cccccc' } });
    expect(result.diagnostics).toEqual([]);
  });

  it('is identical across compiles and carries rules from a document that declares 1.0.0', () => {
    const rules = { rows: { width: 0.2 } };
    const a = compile({ template: template(rules, '1.0.0'), data });
    const b = compile({ template: template(rules), data });
    expect(rulesOf(a)).toEqual(rulesOf(b));
    expect(a.meta?.treeHash).toBe(b.meta?.treeHash);
  });
});
