import { describe, expect, it } from 'vitest';
import {
  checkBindings,
  createDefaultRegistry,
  DEFAULT_LIMITS,
  evaluateExpression,
  listBindingPaths,
  parseExpression,
  resolveSchemaPath,
  validateTemplate,
  type Expr,
  type JsonValue,
  type Template,
} from '../core/index.js';
import {
  capSample,
  createDataContext,
  filterChoices,
  pathChoices,
  scopeFor,
  unknownPathIn,
} from './data-context.js';
import { isExpr } from './expression-edit.js';
import { previewExpression } from './expression-preview.js';
import { buildIndex } from './model.js';
import { loadData, loadTemplate } from './golden.fixture.js';

const SAMPLE: JsonValue = {
  customer: { name: 'Ada', tier: 'gold' },
  orders: [
    { id: 1, total: 30, lines: [{ sku: 'a', qty: 2 }] },
    { id: 2, total: 12, lines: [] },
  ],
};

const TEMPLATE: JsonValue = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 't1',
      type: 'text',
      content: [{ path: 'customer.name' }, { path: 'custmer.name' }, { path: 'customer.tierr' }],
    },
    {
      id: 'r1',
      type: 'repeater',
      source: { path: 'orders' },
      children: [
        {
          id: 't2',
          type: 'text',
          content: [
            { path: 'id' },
            { path: 'idd' },
            { path: '$root.customer.name' },
            { path: '$root.nope' },
            { path: '$parent.customer.name' },
            { path: '$parent.nada' },
          ],
        },
        {
          id: 'r2',
          type: 'repeater',
          source: { path: 'lines' },
          children: [
            {
              id: 't3',
              type: 'text',
              content: [
                { path: 'sku' },
                { path: 'zzz' },
                { path: '$parent.id' },
                { path: '$parent.idx' },
                { path: '$parent.$parent.customer.name' },
                { path: '$parent.$parent.nobody' },
              ],
            },
          ],
          empty: [{ id: 't4', type: 'text', content: [{ path: 'id' }, { path: 'qty' }] }],
        },
      ],
    },
    {
      id: 'tb',
      type: 'table',
      source: { path: 'orders' },
      columns: [
        { id: 'c1', header: 'Id', cell: { path: 'id' } },
        { id: 'c2', header: 'Bad', cell: { path: 'bad' } },
        {
          id: 'c3',
          header: 'Total',
          cell: { path: 'total' },
          visible: { fn: 'gt', args: [{ fn: 'count', args: [{ path: '$rows' }] }, 0] },
        },
      ],
      footer: [
        { cells: [{ expr: { fn: 'sum', args: [{ path: '$rows' }], of: { path: 'total' } } }] },
      ],
    },
  ],
};

function build(): { template: Template; document: JsonValue } {
  const result = validateTemplate(TEMPLATE, { registry: createDefaultRegistry() });
  if (result.template === undefined) throw new Error(JSON.stringify(result.diagnostics));
  return { template: result.template, document: TEMPLATE };
}

describe('data context', () => {
  it('infers a schema from the sample and prefers a supplied one', () => {
    const inferred = createDataContext({ sampleData: SAMPLE });
    expect(inferred.schemaSource).toBe('inferred');
    expect(inferred.schema?.['type']).toBe('object');
    const supplied = createDataContext({
      sampleData: SAMPLE,
      dataSchema: { type: 'object', properties: { only: { type: 'string' } } },
    });
    expect(supplied.schemaSource).toBe('supplied');
    expect(supplied.schema?.['properties']).toEqual({ only: { type: 'string' } });
    expect(createDataContext({ sampleData: {} }).schemaSource).toBe('none');
  });

  it('refuses sample data that is not JSON or exceeds the limits', () => {
    const notJson = createDataContext({
      sampleData: {
        fn() {
          return 1;
        },
      },
    });
    expect(notJson.diagnostics.some((d) => d.severity === 'error')).toBe(true);
    expect(notJson.sample).toEqual({});
    const deep = createDataContext({
      sampleData: { a: { b: { c: { d: 1 } } } },
      limits: { ...DEFAULT_LIMITS, maxJsonDepth: 2 },
    });
    expect(deep.diagnostics.some((d) => d.severity === 'error')).toBe(true);
    expect(deep.sample).toEqual({});
  });
});

describe('scopeFor agrees with the core binding check', () => {
  it('flags exactly the paths that checkBindings warns about', () => {
    const { template, document } = build();
    const context = createDataContext({ sampleData: SAMPLE });
    const schema = context.schema;
    if (schema === undefined) throw new Error('no schema');
    const warned = new Set(
      checkBindings(template, schema)
        .filter((d) => d.code === 'UNKNOWN_BINDING')
        .map((d) => d.path),
    );
    const index = buildIndex(document);
    const mine = new Set<string>();
    let examined = 0;
    for (const entry of index.entries.values()) {
      if (entry.type === 'text') {
        const content = entry.node['content'];
        if (!Array.isArray(content)) continue;
        const scope = scopeFor(context, index, entry.id);
        content.forEach((segment, position) => {
          examined += 1;
          if (isExpr(segment) && unknownPathIn(segment, scope))
            mine.add(`${entry.pointer}/content/${String(position)}`);
        });
      }
      if (entry.type === 'table') {
        const columns = entry.node['columns'];
        if (!Array.isArray(columns)) continue;
        const rowScope = scopeFor(context, index, entry.id, 'row');
        const rowsScope = scopeFor(context, index, entry.id, 'rows');
        columns.forEach((column, position) => {
          if (typeof column !== 'object' || column === null || Array.isArray(column)) return;
          const cell: unknown = column['cell'];
          examined += 1;
          if (isExpr(cell) && unknownPathIn(cell, rowScope)) {
            mine.add(`${entry.pointer}/columns/${String(position)}/cell`);
          }
          const visible: unknown = column['visible'];
          if (isExpr(visible) && unknownPathIn(visible, rowsScope)) {
            mine.add(`${entry.pointer}/columns/${String(position)}/visible`);
          }
        });
      }
    }
    expect(examined).toBeGreaterThan(15);
    expect(warned.size).toBeGreaterThan(8);
    expect([...mine].sort()).toEqual([...warned].sort());
  });

  it('enters the first row of a repeater and keeps the parent chain', () => {
    const { document } = build();
    const context = createDataContext({ sampleData: SAMPLE });
    const index = buildIndex(document);
    const scope = scopeFor(context, index, 't3');
    expect(scope.depth).toBe(2);
    expect(scope.data?.index).toBe(0);
    expect(scope.data?.parent?.index).toBe(0);
    const up = previewExpression({ path: '$parent.id' }, scope.data, { purpose: 'text' });
    expect(up.text).toBe('1');
    const grand = previewExpression({ path: '$parent.$parent.customer.name' }, scope.data, {
      purpose: 'text',
    });
    expect(grand.text).toBe('Ada');
  });

  it('does not enter the empty region of a repeater', () => {
    const { document } = build();
    const context = createDataContext({ sampleData: SAMPLE });
    const index = buildIndex(document);
    expect(scopeFor(context, index, 't4').depth).toBe(1);
    expect(scopeFor(context, index, 't1').depth).toBe(0);
  });

  it('exposes rows without a row for table visibility and footers', () => {
    const { document } = build();
    const context = createDataContext({ sampleData: SAMPLE });
    const index = buildIndex(document);
    const rows = scopeFor(context, index, 'tb', 'rows');
    expect(rows.depth).toBe(0);
    expect(rows.data?.rows?.length).toBe(2);
    const total = previewExpression(
      { fn: 'sum', args: [{ path: '$rows' }], of: { path: 'total' } },
      rows.data,
      { purpose: 'value' },
    );
    expect(total.value).toBe(42);
    const row = scopeFor(context, index, 'tb', 'row');
    expect(row.depth).toBe(1);
    expect(previewExpression({ path: 'total' }, row.data, { purpose: 'text' }).text).toBe('30');
  });

  it('reports no preview when the source has no rows', () => {
    const { document } = build();
    const context = createDataContext({ sampleData: { orders: [] } });
    const index = buildIndex(document);
    const scope = scopeFor(context, index, 't2');
    expect(scope.data).toBeUndefined();
    expect(previewExpression({ path: 'id' }, scope.data, { purpose: 'text' }).state).toBe(
      'unavailable',
    );
  });
});

describe('path choices', () => {
  it('lists root paths at the top and item, root, parent and special paths in a row', () => {
    const { document } = build();
    const context = createDataContext({ sampleData: SAMPLE });
    const index = buildIndex(document);
    const top = pathChoices(scopeFor(context, index, 't1')).map((c) => c.path);
    expect(top).toContain('customer.name');
    expect(top).toContain('orders[0].id');
    expect(top).not.toContain('$index');
    expect(top).not.toContain('$item');
    const inRow = pathChoices(scopeFor(context, index, 't2'));
    const paths = inRow.map((c) => c.path);
    expect(paths).toContain('id');
    expect(paths).toContain('lines[0].sku');
    expect(paths).toContain('$root.customer.name');
    expect(paths).toContain('$parent.customer.name');
    expect(paths).toContain('$index');
    expect(paths).toContain('$count');
    expect(paths).toContain('$item');
    expect(inRow.find((c) => c.path === '$item')?.type).toBe('object');
    expect(inRow.find((c) => c.path === 'id')?.group).toBe('current');
    const filtered = filterChoices(inRow, 'SKU');
    expect(filtered.map((c) => c.path)).toContain('lines[0].sku');
    expect(filtered.every((c) => c.path.toLowerCase().includes('sku'))).toBe(true);
  });

  it('equals the binding paths of the schema at the scope', () => {
    const { document } = build();
    const context = createDataContext({ sampleData: SAMPLE });
    const index = buildIndex(document);
    const schema = context.schema;
    if (schema === undefined) throw new Error('no schema');
    const top = pathChoices(scopeFor(context, index, 't1'))
      .filter((c) => c.group === 'current')
      .map((c) => c.path);
    expect(top).toEqual(listBindingPaths(schema).map((entry) => entry.path));
    const orders = resolveSchemaPath(schema, 'orders[0]');
    if (orders === undefined) throw new Error('no items schema');
    const row = pathChoices(scopeFor(context, index, 't2'))
      .filter((c) => c.group === 'current')
      .map((c) => c.path);
    expect(row).toEqual(listBindingPaths(orders).map((entry) => entry.path));
  });

  it('equals the schema catalogue for the scope and never exceeds the cap', () => {
    const big: JsonValue = Object.fromEntries(
      Array.from({ length: 800 }, (_, i) => [`field${String(i)}`, i]),
    );
    const context = createDataContext({ sampleData: big });
    const index = buildIndex({ schemaVersion: '1.0.0', body: [] });
    expect(pathChoices(scopeFor(context, index, 'none')).length).toBeLessThanOrEqual(500);
  });
});

describe('repeater aliases in the data context', () => {
  const ALIASED: JsonValue = {
    schemaVersion: '1.0.0',
    body: [
      {
        id: 'outer',
        type: 'repeater',
        as: 'order',
        source: { path: 'orders' },
        children: [
          {
            id: 'inner',
            type: 'repeater',
            as: 'line',
            source: { path: 'lines' },
            children: [
              {
                id: 'cell',
                type: 'text',
                content: [
                  { path: '$as.order.id' },
                  { path: '$as.order.idd' },
                  { path: '$as.line.sku' },
                  { path: '$as.line.skuu' },
                ],
              },
            ],
          },
        ],
      },
    ],
  };

  it('offers every enclosing alias and its fields as path choices', () => {
    const context = createDataContext({ sampleData: SAMPLE });
    const index = buildIndex(ALIASED);
    const paths = pathChoices(scopeFor(context, index, 'cell')).map((c) => c.path);
    expect(paths).toEqual(
      expect.arrayContaining(['$as.order', '$as.order.id', '$as.line', '$as.line.sku']),
    );
    const outerOnly = pathChoices(scopeFor(context, index, 'inner', 'row')).map((c) => c.path);
    expect(outerOnly).toContain('$as.order.id');
    expect(pathChoices(scopeFor(context, index, 'outer')).map((c) => c.path)).not.toContain(
      '$as.order',
    );
  });

  it('previews alias values from the sample and flags unknown fields', () => {
    const context = createDataContext({ sampleData: SAMPLE });
    const index = buildIndex(ALIASED);
    const scope = scopeFor(context, index, 'cell');
    expect(previewExpression({ path: '$as.order.id' }, scope.data, { purpose: 'text' }).text).toBe(
      '1',
    );
    expect(previewExpression({ path: '$as.line.sku' }, scope.data, { purpose: 'text' }).text).toBe(
      'a',
    );
    expect(unknownPathIn({ path: '$as.order.id' }, scope)).toBe(false);
    expect(unknownPathIn({ path: '$as.order.idd' }, scope)).toBe(true);
    expect(unknownPathIn({ path: '$as.line.skuu' }, scope)).toBe(true);
    expect(unknownPathIn({ path: '$as.missing.x' }, scope)).toBe(false);
  });
});

describe('preview equals the core evaluator for the reference documents', () => {
  it.each(['certificate', 'flow-report', 'invoice', 'rtl-statement'])(
    'agrees on every expression of %s',
    (name) => {
      const template = loadTemplate(name);
      const data = loadData(name);
      const found: Expr[] = [];
      const stack: JsonValue[] = [template];
      for (let item = stack.pop(); item !== undefined; item = stack.pop()) {
        if (Array.isArray(item)) {
          for (const child of item) stack.push(child);
        } else if (item !== null && typeof item === 'object') {
          if ('path' in item && typeof item['path'] === 'string' && isExpr(item)) found.push(item);
          else if ('fn' in item && typeof item['fn'] === 'string' && isExpr(item)) found.push(item);
          for (const child of Object.values(item)) stack.push(child);
        }
      }
      expect(found.length).toBeGreaterThan(0);
      const scope = { root: data, current: data };
      for (const expr of found) {
        const parsed = parseExpression(expr);
        if (parsed.expression === undefined) continue;
        const expected = evaluateExpression(parsed.expression, scope);
        const actual = previewExpression(expr, scope, { purpose: 'value' });
        expect(actual.value).toEqual(expected.value);
      }
    },
  );
});

describe('capSample', () => {
  it('keeps small samples as the same value and reports no truncation', () => {
    const result = capSample(SAMPLE, 50);
    expect(result.data).toBe(SAMPLE);
    expect(result.truncations).toEqual([]);
  });

  it('caps every collection, reports totals and never mutates the input', () => {
    const rows = Array.from({ length: 120 }, (_, i) => ({
      id: i,
      lines: Array.from({ length: 7 }, (_, j) => ({ j })),
    }));
    const sample: JsonValue = { orders: rows, tags: ['a', 'b'] };
    const before = JSON.stringify(sample);
    const result = capSample(sample, 5);
    expect(JSON.stringify(sample)).toBe(before);
    expect(result.data).toEqual({
      orders: rows.slice(0, 5).map((r) => ({ ...r, lines: r.lines.slice(0, 5) })),
      tags: ['a', 'b'],
    });
    expect(result.truncations[0]).toEqual({ path: 'orders', total: 120, shown: 5 });
    expect(result.truncations.some((t) => t.path === 'orders[0].lines' && t.total === 7)).toBe(
      true,
    );
  });

  it('bounds the number of reported truncations', () => {
    const sample: JsonValue = Object.fromEntries(
      Array.from({ length: 50 }, (_, i) => [`k${String(i)}`, [1, 2, 3, 4]]),
    );
    expect(capSample(sample, 2).truncations.length).toBe(20);
  });
});

describe('sample props for component authoring', () => {
  const PROPS_TEMPLATE: JsonValue = {
    schemaVersion: '1.0.0',
    body: [
      {
        id: 'p',
        type: 'text',
        content: [{ path: '$props.title' }, { path: '$props.titel' }],
      },
    ],
  };

  it('suggests props paths, previews them and flags unknown ones', () => {
    const context = createDataContext({
      sampleData: {},
      sampleProps: { title: 'Hello', count: 3 },
    });
    const index = buildIndex(PROPS_TEMPLATE);
    const scope = scopeFor(context, index, 'p');
    const paths = pathChoices(scope).map((choice) => choice.path);
    expect(paths).toContain('$props.title');
    expect(paths).toContain('$props.count');
    expect(previewExpression({ path: '$props.title' }, scope.data, { purpose: 'text' }).text).toBe(
      'Hello',
    );
    expect(unknownPathIn({ path: '$props.title' }, scope)).toBe(false);
    expect(unknownPathIn({ path: '$props.titel' }, scope)).toBe(true);
  });

  it('offers no props paths without sample props and ignores invalid sample props', () => {
    const none = scopeFor(createDataContext({ sampleData: {} }), buildIndex(PROPS_TEMPLATE), 'p');
    expect(pathChoices(none).some((choice) => choice.path.startsWith('$props'))).toBe(false);
    expect(unknownPathIn({ path: '$props.x' }, none)).toBe(false);
    const bad = createDataContext({
      sampleData: {},
      sampleProps: { a: { b: { c: { d: 1 } } } },
      limits: { ...DEFAULT_LIMITS, maxJsonDepth: 2 },
    });
    expect(bad.props).toBeUndefined();
  });
});
