import { describe, expect, it } from 'vitest';
import type { RdtFieldList } from '../rdt/types.js';
import { compile } from './compile.js';

const template = (node: Record<string, unknown>): unknown => ({
  schemaVersion: '1.1.0',
  config: { tokens: { brand: '#112233' } },
  body: [{ id: 'fl', type: 'fieldList', ...node }],
});

function fieldListOf(result: ReturnType<typeof compile>): RdtFieldList {
  const node = result.tree?.body[0];
  if (node?.kind !== 'fieldList') throw new Error('expected a fieldList node in the tree');
  return node;
}

describe('fieldList in the compiler', () => {
  it('resolves literal and bound labels and values', () => {
    const result = compile({
      template: template({
        items: [
          { id: 'name', label: ['Patient'], value: { path: 'patient.name' } },
          { id: 'mrn', label: ['MRN ', { path: 'patient.mrn' }], value: 'static' },
        ],
      }),
      data: { patient: { name: 'Ada Lovelace', mrn: '4471' } },
    });
    expect(result.ok).toBe(true);
    const node = fieldListOf(result);
    expect(node.items).toEqual([
      {
        id: 'name',
        label: [{ text: 'Patient', bound: false }],
        value: { text: 'Ada Lovelace', bound: true },
        span: 1,
      },
      {
        id: 'mrn',
        label: [
          { text: 'MRN ', bound: false },
          { text: '4471', bound: true },
        ],
        value: { text: 'static', bound: false },
        span: 1,
      },
    ]);
  });

  it('applies the default columns, gap and layout', () => {
    const result = compile({
      template: template({ items: [{ id: 'a', label: ['A'], value: 'v' }] }),
      data: {},
    });
    const node = fieldListOf(result);
    expect(node.columns).toBe(2);
    expect(node.gap).toBe(4);
    expect(node.layout).toBe('stacked');
  });

  it('respects explicit columns, gap, layout and span', () => {
    const result = compile({
      template: template({
        columns: 4,
        gap: 6,
        layout: 'inline',
        items: [{ id: 'a', label: ['A'], value: 'v', span: 2 }],
      }),
      data: {},
    });
    const node = fieldListOf(result);
    expect(node.columns).toBe(4);
    expect(node.gap).toBe(6);
    expect(node.layout).toBe('inline');
    expect(node.items[0]?.span).toBe(2);
  });

  it('resolves labelStyle and valueStyle, including token colors', () => {
    const result = compile({
      template: template({
        items: [{ id: 'a', label: ['A'], value: 'v' }],
        labelStyle: { color: { token: 'brand' }, fontWeight: 600 },
        valueStyle: { fontSize: 11 },
      }),
      data: {},
    });
    const node = fieldListOf(result);
    expect(node.labelStyle).toMatchObject({ color: '#112233', fontWeight: 600 });
    expect(node.valueStyle).toMatchObject({ fontSize: 11 });
  });

  it('leaves a fieldList without labelStyle or valueStyle exactly as before', () => {
    const result = compile({
      template: template({ items: [{ id: 'a', label: ['A'], value: 'v' }] }),
      data: {},
    });
    const node = fieldListOf(result);
    expect(node).not.toHaveProperty('labelStyle');
    expect(node).not.toHaveProperty('valueStyle');
  });

  it('applies the missing-data policy to a bound value', () => {
    const result = compile({
      template: template({ items: [{ id: 'a', label: ['A'], value: { path: 'missing' } }] }),
      data: {},
      config: { missingData: 'placeholder' },
    });
    expect(result.ok).toBe(true);
    const node = fieldListOf(result);
    expect(node.items[0]?.value.text).not.toBe('');
  });

  it('reports a diagnostic when two items share an id', () => {
    const result = compile({
      template: template({
        items: [
          { id: 'dup', label: ['A'], value: 'v' },
          { id: 'dup', label: ['B'], value: 'w' },
        ],
      }),
      data: {},
    });
    expect(result.diagnostics.some((d) => d.code === 'DUPLICATE_ID')).toBe(true);
  });
});
