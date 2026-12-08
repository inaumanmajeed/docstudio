import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compile } from '../compile/compile.js';
import { isJsonValue, type JsonValue } from '../json.js';
import { validateTemplate } from '../validation/template.js';
import { checkBindings } from './bindings.js';
import { inferDataSchema } from './infer.js';
import { listBindingPaths, resolveSchemaPath } from './paths.js';
import type { DataSchema } from './schema.js';
import { isValidTemplate } from '../validation/structure.js';
import type { Template } from '../template/types.js';

const text = (id: string, ...content: unknown[]): Record<string, unknown> => ({
  id,
  type: 'text',
  content,
});
const path = (p: string, fallback?: unknown): unknown =>
  fallback === undefined ? { path: p } : { path: p, fallback };

function templateOf(body: unknown[]): Template {
  const candidate = { schemaVersion: '1.0.0', body };
  if (!isValidTemplate(candidate)) throw new Error('invalid template');
  return candidate;
}

const SAMPLE: JsonValue = {
  invoice: { number: 'INV-1', taxRate: 0.1, notes: null },
  customer: { name: 'Ada', address: { city: 'London' } },
  items: [
    { name: 'A', quantity: 2, price: 10.5, tags: ['x'] },
    { name: 'B', quantity: 3, price: 4 },
  ],
};

describe('inferDataSchema', () => {
  it('infers types, properties, required keys and items', () => {
    const schema = inferDataSchema(SAMPLE);
    expect(schema).toMatchObject({ type: 'object', required: ['customer', 'invoice', 'items'] });
    expect(resolveSchemaPath(schema, 'invoice.number')).toEqual({ type: 'string' });
    expect(resolveSchemaPath(schema, 'invoice.notes')).toEqual({ type: 'null' });
    expect(resolveSchemaPath(schema, 'items[0].quantity')).toEqual({ type: 'integer' });
    expect(resolveSchemaPath(schema, 'items[0].price')).toEqual({ type: 'number' });
    expect(resolveSchemaPath(schema, 'items[0]')).toMatchObject({
      type: 'object',
      required: ['name', 'price', 'quantity'],
    });
  });
  it('merges array items: unions types, folds integer into number and intersects required keys', () => {
    const schema = inferDataSchema({ rows: [{ a: 1, b: 'x' }, { a: 2.5, c: null }, { a: null }] });
    const item = resolveSchemaPath(schema, 'rows[0]');
    expect(item).toMatchObject({ type: 'object' });
    expect(item?.['required']).toEqual(['a']);
    expect(resolveSchemaPath(schema, 'rows[0].a')).toEqual({ type: ['null', 'number'] });
    expect(resolveSchemaPath(schema, 'rows[0].b')).toEqual({ type: 'string' });
    const mixed = inferDataSchema([1, 'a', 2]);
    expect(mixed).toEqual({ type: 'array', items: { type: ['integer', 'string'] } });
  });
  it('handles scalars, empty containers and sampling limits', () => {
    expect(inferDataSchema(5)).toEqual({ type: 'integer' });
    expect(inferDataSchema('x')).toEqual({ type: 'string' });
    expect(inferDataSchema(null)).toEqual({ type: 'null' });
    expect(inferDataSchema([])).toEqual({ type: 'array' });
    expect(inferDataSchema({})).toEqual({ type: 'object', properties: {} });
    const rows = [{ a: 1 }, { a: 2 }, { b: 3 }];
    expect(
      resolveSchemaPath(inferDataSchema({ rows }, { sampleLimit: 2 }), 'rows[0].b'),
    ).toBeUndefined();
    expect(resolveSchemaPath(inferDataSchema({ rows }), 'rows[0].b')).toEqual({ type: 'integer' });
  });
  it('treats hostile keys as plain data', () => {
    const hostile: unknown = JSON.parse(
      '{"__proto__":{"x":1},"constructor":"c","a":{"__proto__":2}}',
    );
    if (!isJsonValue(hostile)) throw new Error('not json');
    const schema = inferDataSchema(hostile);
    expect(Object.keys(schema['properties'] ?? {})).toEqual(['__proto__', 'a', 'constructor']);
    expect(Object.hasOwn(Object.prototype, 'x')).toBe(false);
    expect(listBindingPaths(schema).map((p) => p.path)).toEqual(['a']);
  });
  it('never throws on arbitrary JSON and is stable', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        const candidate: unknown = value;
        if (!isJsonValue(candidate)) return;
        const first = inferDataSchema(candidate);
        expect(JSON.stringify(inferDataSchema(candidate))).toBe(JSON.stringify(first));
        expect(typeof first['type']).not.toBe('undefined');
      }),
      { numRuns: 300 },
    );
  });
  it('infers a deep structure without recursion problems', () => {
    let deep: JsonValue = 1;
    for (let i = 0; i < 100; i += 1) deep = { n: deep };
    expect(inferDataSchema(deep)).toMatchObject({ type: 'object' });
  });
});

describe('listBindingPaths', () => {
  it('lists paths with types in a stable order', () => {
    const paths = listBindingPaths(inferDataSchema(SAMPLE));
    expect(paths.map((p) => `${p.path}:${p.type}`)).toEqual([
      'customer:object',
      'customer.address:object',
      'customer.address.city:string',
      'customer.name:string',
      'invoice:object',
      'invoice.notes:null',
      'invoice.number:string',
      'invoice.taxRate:number',
      'items:array',
      'items[0]:object',
      'items[0].name:string',
      'items[0].price:number',
      'items[0].quantity:integer',
      'items[0].tags:array',
      'items[0].tags[0]:string',
    ]);
  });
  it('bounds the number of paths and the depth and skips inexpressible names', () => {
    const schema = inferDataSchema({ 'a b': 1, 'x.y': 2, ok: { deep: { deeper: 1 } } });
    expect(listBindingPaths(schema).map((p) => p.path)).toEqual([
      'ok',
      'ok.deep',
      'ok.deep.deeper',
    ]);
    expect(listBindingPaths(schema, { maxPaths: 2 })).toHaveLength(2);
    expect(listBindingPaths(schema, { maxDepth: 1 }).map((p) => p.path)).toEqual(['ok']);
    expect(listBindingPaths({})).toEqual([]);
  });
  it('resolves paths against a schema and rejects non-relative paths', () => {
    const schema = inferDataSchema(SAMPLE);
    expect(resolveSchemaPath(schema, 'customer.name')).toEqual({ type: 'string' });
    expect(resolveSchemaPath(schema, 'customer.nope')).toBeUndefined();
    for (const bad of ['$root.customer', '$parent.x', '', 'a..b', '__proto__.x']) {
      expect(resolveSchemaPath(schema, bad)).toBeUndefined();
    }
  });
});

describe('checkBindings', () => {
  const schema = inferDataSchema(SAMPLE);
  const check = (body: unknown[], against: DataSchema = schema) =>
    checkBindings(templateOf(body), against).map((d) => `${d.code}@${d.path}`);

  it('accepts bindings that match the schema', () => {
    const body = [
      text('a', path('customer.name'), path('customer.address.city'), path('invoice.notes')),
      {
        id: 'r',
        type: 'repeater',
        source: path('items'),
        children: [
          text(
            'i',
            path('name'),
            path('$parent.customer.name'),
            path('$root.invoice.number'),
            path('$index'),
          ),
        ],
      },
    ];
    expect(check(body)).toEqual([]);
  });
  it('reports unknown paths with a suggestion', () => {
    const diagnostics = checkBindings(
      templateOf([text('a', path('customer.nmae'), path('missing'))]),
      schema,
    );
    expect(diagnostics.map((d) => [d.code, d.severity, d.path])).toEqual([
      ['UNKNOWN_BINDING', 'warning', '/body/0/content/0'],
      ['UNKNOWN_BINDING', 'warning', '/body/0/content/1'],
    ]);
    expect(diagnostics[0]?.message).toContain('did you mean "name"?');
    expect(diagnostics[1]?.message).not.toContain('did you mean');
  });
  it('reports objects and arrays bound as text and non-lists used as sources', () => {
    const body = [
      text('a', path('customer'), path('items'), path('customer.name')),
      { id: 'r', type: 'repeater', source: path('customer.name'), children: [] },
    ];
    expect(check(body)).toEqual([
      'BINDING_TYPE@/body/0/content/0',
      'BINDING_TYPE@/body/0/content/1',
      'BINDING_TYPE@/body/1/source',
    ]);
  });
  it('checks a bound image src like other bound text', () => {
    expect(check([{ id: 'i', type: 'image', src: path('customer.name') }])).toEqual([]);
    expect(check([{ id: 'i', type: 'image', src: path('customer.nmae') }])).toEqual([
      'UNKNOWN_BINDING@/body/0/src',
    ]);
    expect(check([{ id: 'i', type: 'image', src: path('customer') }])).toEqual([
      'BINDING_TYPE@/body/0/src',
    ]);
  });
  it('checks a wrapped styled run the same as a bare one, pointing at its own text', () => {
    const styled = (p: string) => ({ text: path(p), style: { fontWeight: 'bold' } });
    expect(check([text('t', styled('customer.name'))])).toEqual([]);
    expect(check([text('t', styled('customer.nmae'))])).toEqual([
      'UNKNOWN_BINDING@/body/0/content/0/text',
    ]);
    expect(check([text('t', styled('customer'))])).toEqual(['BINDING_TYPE@/body/0/content/0/text']);
  });
  it('checks checkbox.checked with no binding-type check, like when', () => {
    expect(check([{ id: 'c', type: 'checkbox', checked: path('customer.nmae') }])).toEqual([
      'UNKNOWN_BINDING@/body/0/checked',
    ]);
    expect(check([{ id: 'c', type: 'checkbox', checked: path('customer') }])).toEqual([]);
  });
  it('is a no-op for icon, like divider or shape', () => {
    expect(check([{ id: 'i', type: 'icon', name: 'check' }])).toEqual([]);
  });
  it('follows repeater, table, parent, rows and aggregate scopes', () => {
    const body = [
      {
        id: 't',
        type: 'table',
        source: path('items'),
        columns: [
          { id: 'n', header: 'N', cell: path('name') },
          { id: 'bad', header: 'B', cell: path('nme') },
          { id: 'p', header: 'P', cell: path('$parent.customer.nam') },
          {
            id: 'v',
            header: 'V',
            cell: path('quantity'),
            visible: { fn: 'gt', args: [{ fn: 'count', args: [path('$rows')] }, 1] },
          },
        ],
        footer: [
          {
            cells: [
              {
                expr: {
                  fn: 'sum',
                  args: [path('$rows')],
                  of: { fn: 'mul', args: [path('quantity'), path('price')] },
                },
              },
              { expr: { fn: 'sum', args: [path('items')], of: path('qty') } },
            ],
          },
        ],
      },
      {
        id: 'r',
        type: 'repeater',
        source: path('items'),
        children: [
          {
            id: 'in',
            type: 'repeater',
            source: path('tags'),
            children: [
              text(
                'tg',
                path('$parent.name'),
                path('$parent.$parent.invoice.number'),
                path('$parent.nme'),
              ),
            ],
          },
        ],
      },
    ];
    expect(check(body)).toEqual([
      'UNKNOWN_BINDING@/body/0/columns/1/cell',
      'UNKNOWN_BINDING@/body/0/columns/2/cell',
      'UNKNOWN_BINDING@/body/0/footer/0/cells/1/expr/of',
      'UNKNOWN_BINDING@/body/1/children/0/children/0/content/2',
    ]);
  });
  it('checks field list labels and values', () => {
    const body = [
      {
        id: 'fl',
        type: 'fieldList',
        items: [
          { id: 'a', label: ['Customer'], value: path('customer.name') },
          { id: 'b', label: [path('customer.nmae')], value: path('nope') },
        ],
      },
    ];
    expect(check(body)).toEqual([
      'UNKNOWN_BINDING@/body/0/items/1/label/0',
      'UNKNOWN_BINDING@/body/0/items/1/value',
    ]);
  });
  it('checks conditions, fallbacks, props, slots, qr and the page regions', () => {
    const body = [
      {
        ...text('a', 'x'),
        when: path('nope1'),
        styleWhen: [{ when: path('nope2'), style: { color: '#000000' } }],
      },
      text('b', path('customer.nme', path('nope3'))),
      { id: 'q', type: 'qr', value: path('nope4') },
      {
        id: 'c',
        type: 'component',
        ref: 'x@1.0.0',
        props: { p: path('nope5') },
        slots: { s: [text('in', path('nope6'))] },
      },
    ];
    const template = {
      schemaVersion: '1.0.0',
      imports: [{ alias: 'x', ref: 'x@1.0.0' }],
      page: {
        header: { height: 10, children: [text('h', path('nope7'))] },
        watermark: { text: [{ text: path('nope8'), style: { fontWeight: 'bold' } }] },
      },
      body,
    };
    if (!isValidTemplate(template)) throw new Error('invalid');
    const found = checkBindings(template, schema)
      .map((d) => d.path)
      .sort();
    expect(found).toEqual(
      [
        '/body/0/styleWhen/0/when',
        '/body/0/when',
        '/body/1/content/0',
        '/body/1/content/0/fallback',
        '/body/2/value',
        '/body/3/props/p',
        '/body/3/slots/s/0/content/0',
        '/page/header/children/0/content/0',
        '/page/watermark/text/0/text',
      ].sort(),
    );
  });
  it('treats untyped or unknown schema parts as unknown and never reports them', () => {
    expect(check([text('a', path('anything.at.all'))], {})).toEqual([]);
    expect(check([text('a', path('x.y'))], { type: 'object' })).toEqual([]);
    expect(
      check([text('a', path('x.y'), path('x.z'))], { type: 'object', properties: { x: {} } }),
    ).toEqual([]);
    expect(
      check([text('a', path('x.y'))], {
        type: 'object',
        properties: { x: { type: 'object', additionalProperties: { type: 'string' } } },
      }),
    ).toEqual([]);
    expect(
      check([text('a', path('x.y'))], { type: 'object', properties: { x: { type: 'string' } } }),
    ).toEqual(['UNKNOWN_BINDING@/body/0/content/0']);
    expect(
      check([text('a', path('x'))], {
        type: ['object', 'null'],
        properties: { x: { type: ['string', 'null'] } },
      }),
    ).toEqual([]);
  });
  it('ignores hostile schema content and never throws', () => {
    const hostile: unknown = JSON.parse(
      '{"type":"object","properties":{"__proto__":{"type":"string"},"a":5,"b":{"type":7}},"required":3}',
    );
    if (
      !isJsonValue(hostile) ||
      typeof hostile !== 'object' ||
      hostile === null ||
      Array.isArray(hostile)
    )
      throw new Error('not json');
    expect(() => check([text('a', path('a'), path('b'), path('c'))], hostile)).not.toThrow();
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        const candidate: unknown = value;
        if (
          !isJsonValue(candidate) ||
          typeof candidate !== 'object' ||
          candidate === null ||
          Array.isArray(candidate)
        )
          return;
        expect(Array.isArray(checkBindings(templateOf([text('a', path('a.b'))]), candidate))).toBe(
          true,
        );
      }),
      { numRuns: 200 },
    );
  });
});

describe('integration', () => {
  const body = [
    text('a', path('customer.nmae')),
    { id: 'r', type: 'repeater', source: path('customer'), children: [] },
  ];
  const template = { schemaVersion: '1.0.0', body };
  it('adds only warnings through validateTemplate', () => {
    const plain = validateTemplate(template);
    const assisted = validateTemplate(template, { dataSchema: inferDataSchema(SAMPLE) });
    expect(plain.diagnostics).toEqual([]);
    expect(assisted.valid).toBe(true);
    expect(assisted.diagnostics.map((d) => d.code)).toEqual(['UNKNOWN_BINDING', 'BINDING_TYPE']);
    expect(assisted.diagnostics.every((d) => d.severity === 'warning')).toBe(true);
  });
  it('never changes the compiled tree, hashes or ok', () => {
    const without = compile({ template, data: SAMPLE });
    const withSchema = compile({ template, data: SAMPLE, dataSchema: inferDataSchema(SAMPLE) });
    expect(JSON.stringify(withSchema.tree)).toBe(JSON.stringify(without.tree));
    expect(withSchema.meta?.treeHash).toBe(without.meta?.treeHash);
    expect(withSchema.meta?.templateHash).toBe(without.meta?.templateHash);
    expect(withSchema.ok).toBe(without.ok);
    expect(withSchema.diagnostics.length).toBeGreaterThan(without.diagnostics.length);
    expect(withSchema.meta?.warnings).toBeGreaterThan(without.meta?.warnings ?? 0);
  });
});
