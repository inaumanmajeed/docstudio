import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { canonicalize } from '../canonical.js';
import type { ApplicationConfig } from '../config/types.js';
import type { ComponentStore } from '../composite/types.js';
import { deepFreeze } from '../migration/migrations.fixture.js';
import type { RdtNode, RdtTable } from '../rdt/types.js';
import { templateArbitrary } from '../template.arbitrary.fixture.js';
import { compile } from './compile.js';

const text = (id: string, ...content: unknown[]): Record<string, unknown> => ({
  id,
  type: 'text',
  content,
});
const template = (
  body: unknown[],
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({
  schemaVersion: '1.0.0',
  body,
  ...extra,
});
const path = (p: string, fallback?: unknown): unknown =>
  fallback === undefined ? { path: p } : { path: p, fallback };
const blank: ApplicationConfig = { missingData: 'blank' };

function run(
  body: unknown[],
  data: unknown,
  options: {
    extra?: Record<string, unknown>;
    config?: ApplicationConfig;
    components?: ComponentStore;
  } = {},
) {
  return compile({
    template: template(body, options.extra),
    data,
    config: options.config ?? blank,
    ...(options.components === undefined ? {} : { components: options.components }),
  });
}

function bodyOf(result: ReturnType<typeof compile>): readonly RdtNode[] {
  if (result.tree === undefined) throw new Error(JSON.stringify(result.diagnostics));
  return result.tree.body;
}

function textOf(node: RdtNode | undefined): string {
  if (node?.kind !== 'text') throw new Error('not text');
  return node.runs.map((r) => r.text).join('');
}

function idsOf(nodes: readonly RdtNode[], found: string[] = []): string[] {
  for (const node of nodes) {
    found.push(node.id);
    if ('children' in node) idsOf(node.children, found);
  }
  return found;
}

function structuredCopy(value: unknown): unknown {
  const copy: unknown = JSON.parse(JSON.stringify(value));
  return copy;
}

describe('pipeline', () => {
  it('returns the page, resolved dimensions and the body', () => {
    const result = run(
      [text('a', 'hello')],
      {},
      {
        config: {
          ...blank,
          locale: 'ar',
          page: { size: 'A4', orientation: 'landscape', margins: 10, direction: 'rtl' },
        },
      },
    );
    expect(result.ok).toBe(true);
    expect(result.tree?.rdtVersion).toBe('1');
    expect(result.tree?.page).toMatchObject({
      width: 297,
      height: 210,
      orientation: 'landscape',
      direction: 'rtl',
      locale: 'ar',
      margins: [10, 10, 10, 10],
      mode: 'flow',
    });
    expect(result.tree?.header).toBeUndefined();
  });
  it('stops with the stage diagnostics when migration, validation, data or configuration fail', () => {
    expect(compile({ template: { schemaVersion: '9.0.0', body: [] }, data: {} })).toMatchObject({
      ok: false,
      tree: undefined,
      diagnostics: [{ code: 'UNSUPPORTED_VERSION' }],
    });
    expect(
      compile({
        template: { schemaVersion: '1.0.0', body: [{ id: 'a', type: 'bogus' }] },
        data: {},
      }).diagnostics[0]?.code,
    ).toBe('SCHEMA_VIOLATION');
    expect(
      compile({ template: template([text('a'), text('a')]), data: {} }).diagnostics[0]?.code,
    ).toBe('DUPLICATE_ID');
    expect(compile({ template: template([]), data: { f: () => 1 } }).diagnostics[0]?.code).toBe(
      'INVALID_JSON_VALUE',
    );
    expect(
      compile({
        template: template([]),
        data: {},
        config: Object.assign({}, blank, { missingData: 'nope' }),
      }).tree,
    ).toBeUndefined();
  });
  it('continues past warnings and reports ok only without errors', () => {
    const warned = run([{ ...text('a', 'x'), styleRef: 'undefined-style' }], {});
    expect(warned.ok).toBe(true);
    expect(warned.diagnostics.some((d) => d.code === 'UNKNOWN_STYLE')).toBe(true);
    const strict = run([text('a', path('missing'))], {}, { config: { missingData: 'error' } });
    expect(strict.tree).toBeDefined();
    expect(strict.ok).toBe(false);
  });
  it('accepts arbitrary JSON data with no schema', () => {
    for (const data of [{}, [], null, 5, 'x', { a: { b: [1, { c: 2 }] } }, [[1], [2]]]) {
      expect(run([text('a', path('a.b[1].c'))], data).ok).toBe(true);
    }
  });
});

describe('page regions', () => {
  it('omits regions from the tree when the template declares none', () => {
    const result = run([text('a', 'x')], {});
    expect(result.tree?.regions).toBeUndefined();
  });
  it('compiles a conditional region into rdt.regions with its slot, show, height and gap', () => {
    const result = run(
      [text('a', 'x')],
      { name: 'Ann' },
      {
        extra: {
          page: {
            regions: [
              {
                id: 'subheader',
                slot: 'subheader',
                show: 'notFirst',
                height: 'auto',
                gap: 2,
                children: [text('sub', path('name'))],
              },
            ],
          },
        },
      },
    );
    expect(result.ok).toBe(true);
    expect(result.tree?.regions).toEqual([
      {
        id: 'subheader',
        slot: 'subheader',
        show: 'notFirst',
        height: 'auto',
        gap: 2,
        children: [expect.objectContaining({ kind: 'text', id: 'sub' })],
      },
    ]);
  });
  it('defaults show to "all" and gap to 0 when absent from the template', () => {
    const result = run(
      [text('a', 'x')],
      {},
      {
        extra: {
          page: {
            regions: [{ id: 'r', slot: 'header', height: 10, children: [text('h', 'hi')] }],
          },
        },
      },
    );
    expect(result.tree?.regions?.[0]).toMatchObject({ show: 'all', gap: 0, height: 10 });
  });
  it('counts region nodes in the compile stats', () => {
    const without = run([text('a', 'x')], {});
    const withRegion = run(
      [text('a', 'x')],
      {},
      {
        extra: {
          page: { regions: [{ id: 'r', slot: 'footer', height: 5, children: [text('f', 'bye')] }] },
        },
      },
    );
    expect(withRegion.meta?.stats.nodes).toBe((without.meta?.stats.nodes ?? 0) + 1);
  });
});

describe('watermark', () => {
  it('omits watermark from the tree when the template declares none', () => {
    expect(run([text('a', 'x')], {}).tree?.watermark).toBeUndefined();
  });
  it('resolves bound and styled text, and defaults opacity and rotate', () => {
    const result = run(
      [text('a', 'x')],
      { status: 'COPY' },
      {
        extra: {
          page: {
            watermark: {
              text: ['DRAFT ', { text: path('status'), style: { fontWeight: 'bold' } }],
            },
          },
        },
      },
    );
    expect(result.tree?.watermark).toMatchObject({
      runs: [
        { text: 'DRAFT ', bound: false },
        { text: 'COPY', bound: true, style: { fontWeight: 'bold' } },
      ],
      opacity: 0.12,
      rotate: -30,
    });
    expect(result.tree?.watermark).not.toHaveProperty('style');
  });
  it('respects explicit opacity, rotate and its own style', () => {
    const result = run(
      [text('a', 'x')],
      {},
      {
        extra: {
          page: {
            watermark: {
              text: ['DRAFT'],
              opacity: 0.3,
              rotate: 15,
              style: { color: '#ff0000' },
            },
          },
        },
      },
    );
    expect(result.tree?.watermark).toMatchObject({
      opacity: 0.3,
      rotate: 15,
      style: { color: '#ff0000' },
    });
  });
  it('applies the missing-data policy to bound watermark text', () => {
    const warned = run(
      [text('a', 'x')],
      {},
      {
        config: { missingData: 'warn' },
        extra: { page: { watermark: { text: [path('nothing')] } } },
      },
    );
    expect(warned.diagnostics).toContainEqual(
      expect.objectContaining({ code: 'MISSING_DATA', path: '/page/watermark/text/0' }),
    );
    expect(warned.tree?.watermark?.runs).toEqual([]);
  });
});

describe('leaf nodes', () => {
  it('binds text with bound and literal runs and merges neighbours', () => {
    const result = run([text('t', 'Hello ', path('name'), ', ', path('last'), '!')], {
      name: 'Ada',
      last: 'Lovelace',
    });
    const [node] = bodyOf(result);
    expect(node?.kind === 'text' ? node.runs : []).toEqual([
      { text: 'Hello ', bound: false },
      { text: 'Ada', bound: true },
      { text: ', ', bound: false },
      { text: 'Lovelace', bound: true },
      { text: '!', bound: false },
    ]);
    const joined = bodyOf(run([text('t', path('a'), path('b'))], { a: 'x', b: 'y' }))[0];
    expect(joined?.kind === 'text' ? joined.runs : []).toEqual([{ text: 'xy', bound: true }]);
  });
  it('resolves a styled run and never merges it into an adjacent unstyled run', () => {
    const body = [
      {
        id: 't',
        type: 'text',
        content: [
          'Result: ',
          { text: path('lab.value'), style: { fontWeight: 'bold' } },
          '!',
          { text: 'also bold', style: { fontWeight: 'bold' } },
        ],
      },
    ];
    const [node] = bodyOf(run(body, { lab: { value: 'Positive' } }));
    const runs = node?.kind === 'text' ? node.runs : [];
    expect(runs).toMatchObject([
      { text: 'Result: ', bound: false },
      { text: 'Positive', bound: true, style: { fontWeight: 'bold' } },
      { text: '!', bound: false },
      { text: 'also bold', bound: false, style: { fontWeight: 'bold' } },
    ]);
    expect(runs[2]).not.toHaveProperty('style');
  });
  it('points a missing-data diagnostic for a styled run at its own text, not the wrapper', () => {
    const body = [
      {
        id: 't',
        type: 'text',
        content: [{ text: path('nothing'), style: { fontWeight: 'bold' } }],
      },
    ];
    const warned = run(body, {}, { config: { missingData: 'warn' } });
    expect(warned.diagnostics).toEqual([
      expect.objectContaining({ code: 'MISSING_DATA', path: '/body/0/content/0/text' }),
    ]);
  });
  it('binds checkbox.checked like when, with no missing-data diagnostic', () => {
    const body = [
      { id: 'a', type: 'checkbox', checked: true },
      { id: 'b', type: 'checkbox', checked: path('flag') },
      { id: 'c', type: 'checkbox', checked: path('missing') },
    ];
    const result = run(body, { flag: true });
    expect(bodyOf(result).map((n) => (n.kind === 'checkbox' ? n.checked : undefined))).toEqual([
      true,
      true,
      false,
    ]);
    expect(result.diagnostics).toEqual([]);
  });
  it('applies the missing-data policy', () => {
    const body = [text('t', 'A', path('nothing'), 'B')];
    expect(textOf(bodyOf(run(body, {}, { config: { missingData: 'blank' } }))[0])).toBe('AB');
    expect(textOf(bodyOf(run(body, {}, { config: { missingData: 'placeholder' } }))[0])).toBe(
      'A-B',
    );
    const warned = run(body, {}, { config: { missingData: 'warn' } });
    expect(warned.diagnostics).toEqual([
      expect.objectContaining({
        code: 'MISSING_DATA',
        severity: 'warning',
        path: '/body/0/content/1',
      }),
    ]);
  });
  it('removes nodes whose when is false and keeps those whose when is true', () => {
    const body = [
      { ...text('a', 'shown'), when: { fn: 'gt', args: [path('n'), 1] } },
      { ...text('b', 'hidden'), when: { fn: 'lt', args: [path('n'), 1] } },
      { ...text('c', 'missing'), when: path('nothing') },
    ];
    expect(bodyOf(run(body, { n: 5 })).map((n) => n.id)).toEqual(['a']);
  });
  it('emits images, dividers, shapes, page numbers, qr and barcode with resolved values', () => {
    const body = [
      { id: 'i', type: 'image', src: 'asset:logo', alt: 'Logo', fit: 'cover' },
      { id: 'd', type: 'divider', thickness: 2, color: { token: 'accent' } },
      { id: 's', type: 'shape', shape: 'rect', fill: '#ff0000', strokeWidth: 1, radius: 3 },
      { id: 'p', type: 'pageNumber', format: 'Page {n}' },
      { id: 'q', type: 'qr', value: path('code'), size: 40 },
      {
        id: 'b',
        type: 'barcode',
        value: { fn: 'concat', args: ['X', path('code')] },
        format: 'code128',
      },
    ];
    const result = run(
      body,
      { code: '123' },
      { config: { ...blank, tokens: { accent: '#00ff00' } } },
    );
    const nodes = bodyOf(result);
    expect(nodes.map((n) => n.kind)).toEqual([
      'image',
      'divider',
      'shape',
      'pageNumber',
      'qr',
      'barcode',
    ]);
    expect(nodes[0]).toMatchObject({ src: 'asset:logo', alt: 'Logo', fit: 'cover' });
    expect(nodes[1]).toMatchObject({ thickness: 2, color: '#00ff00' });
    expect(nodes[2]).toMatchObject({ fill: '#ff0000', strokeWidth: 1, radius: 3 });
    expect(nodes[3]).toMatchObject({ format: 'Page {n}' });
    expect(nodes[4]).toMatchObject({ value: '123', size: 40 });
    expect(nodes[5]).toMatchObject({ value: 'X123', format: 'code128' });
  });
  it('passes pageNumber.counterStyle through unchanged, omitted when absent', () => {
    const body = [
      { id: 'a', type: 'pageNumber', format: 'Page {n}' },
      { id: 'b', type: 'pageNumber', format: 'Page {n}', counterStyle: 'upperRoman' },
    ];
    const [a, b] = bodyOf(run(body, {}));
    expect(a).not.toHaveProperty('counterStyle');
    expect(b).toMatchObject({ counterStyle: 'upperRoman' });
  });
  it('binds a bound image src like qr.value, resolving per record', () => {
    const body = [{ id: 'photo', type: 'image', src: path('patient.photoAssetId') }];
    const result = run(body, { patient: { photoAssetId: 'asset:patients/42.jpg' } });
    expect(bodyOf(result)[0]).toMatchObject({ kind: 'image', src: 'asset:patients/42.jpg' });
  });
  it('applies the missing-data policy to a bound image src like other bound text', () => {
    const body = [{ id: 'photo', type: 'image', src: path('patient.photoAssetId') }];
    expect(bodyOf(run(body, {}, { config: { missingData: 'blank' } }))[0]).toMatchObject({
      src: '',
    });
    const warned = run(body, {}, { config: { missingData: 'warn' } });
    expect(warned.diagnostics).toContainEqual(
      expect.objectContaining({ code: 'MISSING_DATA', path: '/body/0/src' }),
    );
  });
  it('resolves named, inline and conditional styles', () => {
    const body = [
      { ...text('a', 'x'), styleRef: 'title' },
      {
        ...text('b', 'y'),
        style: { color: '#111111' },
        styleWhen: [{ when: { fn: 'gt', args: [path('n'), 5] }, style: { color: '#222222' } }],
      },
    ];
    const result = run(
      body,
      { n: 9 },
      { extra: { styles: { title: { fontSize: 20, fontWeight: 'bold' } } } },
    );
    const [a, b] = bodyOf(result);
    expect(a?.style).toMatchObject({ fontSize: 20, fontWeight: 'bold' });
    expect(b?.style.color).toBe('#222222');
    expect(bodyOf(run(body, { n: 1 }, { extra: { styles: { title: {} } } }))[1]?.style.color).toBe(
      '#111111',
    );
  });
  it('passes an icon node through with resolved color and defaults', () => {
    const body = [
      { id: 'a', type: 'icon', name: 'check' },
      {
        id: 'b',
        type: 'icon',
        name: 'alert',
        size: 8,
        color: { token: 'accent' },
        strokeWidth: 1,
        alt: 'Warning',
        mirror: 'never',
      },
    ];
    const result = run(body, {}, { config: { ...blank, tokens: { accent: '#ff0000' } } });
    const nodes = bodyOf(result);
    expect(nodes[0]).toMatchObject({
      kind: 'icon',
      name: 'check',
      size: 5,
      strokeWidth: 2,
      mirror: 'auto',
    });
    expect(nodes[0]).not.toHaveProperty('color');
    expect(nodes[0]).not.toHaveProperty('alt');
    expect(nodes[1]).toMatchObject({
      kind: 'icon',
      name: 'alert',
      size: 8,
      strokeWidth: 1,
      mirror: 'never',
      color: '#ff0000',
      alt: 'Warning',
    });
  });
});

describe('containers and sections', () => {
  it('carries layout properties and nests children', () => {
    const body = [
      { id: 'st', type: 'stack', gap: 4, align: 'center', children: [text('a', 'x')] },
      { id: 'ro', type: 'row', gap: 2, justify: 'between', children: [text('b', 'y')] },
      { id: 'gr', type: 'grid', columns: [1, 2, 'auto'], gap: 3, children: [text('c', 'z')] },
      {
        id: 'fx',
        type: 'fixed',
        size: { w: 100, h: 50 },
        children: [{ ...text('d', 'w'), frame: { x: 5, y: 6, w: 20 } }],
      },
    ];
    const nodes = bodyOf(run(body, {}));
    expect(nodes[0]).toMatchObject({ kind: 'stack', gap: 4, align: 'center' });
    expect(nodes[1]).toMatchObject({ kind: 'row', gap: 2, justify: 'between' });
    expect(nodes[2]).toMatchObject({ kind: 'grid', columns: [1, 2, 'auto'], gap: 3 });
    const fixed = nodes[3];
    expect(fixed).toMatchObject({ kind: 'fixed', size: { w: 100, h: 50 } });
    expect(fixed && 'children' in fixed ? fixed.children[0] : undefined).toMatchObject({
      frame: { x: 5, y: 6, w: 20 },
    });
  });
  it('enters section configuration for direction and tokens', () => {
    const body = [
      {
        id: 'sec',
        type: 'section',
        config: { direction: 'rtl', tokens: { c: '#abcdef' }, style: { color: { token: 'c' } } },
        children: [text('in', 'x')],
      },
      text('after', 'y'),
    ];
    const [section, after] = bodyOf(
      run(body, {}, { config: { ...blank, tokens: { c: '#000000' } } }),
    );
    expect(section?.style.direction).toBe('rtl');
    const inner = section && 'children' in section ? section.children[0] : undefined;
    expect(inner?.style).toMatchObject({ direction: 'rtl', color: '#abcdef' });
    expect(after?.style.direction).toBe('ltr');
  });
});

describe('plain value lists', () => {
  it('repeats over a list of strings and reads each string with $item', () => {
    const result = run(
      [
        {
          id: 'list',
          type: 'repeater',
          source: path('tags'),
          children: [text('tag', path('$item'), ' #', path('$index'))],
        },
      ],
      { tags: ['alpha', 'beta', 'gamma'] },
    );
    expect(bodyOf(result).map((node) => textOf(node))).toEqual(['alpha #0', 'beta #1', 'gamma #2']);
    expect(result.diagnostics).toEqual([]);
  });
  it('repeats over a list of numbers and aggregates them with $item', () => {
    const result = run([text('sum', { fn: 'sum', args: [path('values')], of: path('$item') })], {
      values: [1, 2, 3.5],
    });
    expect(textOf(bodyOf(result)[0])).toBe('6.5');
  });
  it('builds a one column table from a list of strings', () => {
    const result = run(
      [
        {
          id: 'table',
          type: 'table',
          source: path('names'),
          columns: [{ id: 'name', header: 'Name', cell: path('$item') }],
        },
      ],
      { names: ['Ada', 'Grace'] },
    );
    const table = bodyOf(result)[0];
    if (table?.kind !== 'table') throw new Error('not a table');
    expect(table.rows.map((row) => row.cells[0]?.text)).toEqual(['Ada', 'Grace']);
  });
});

describe('repeater aliases', () => {
  const orders = {
    orders: [
      { id: 'A', lines: [{ sku: 'a1' }, { sku: 'a2' }] },
      { id: 'B', lines: [{ sku: 'b1' }] },
    ],
  };
  it('names the item of each level so nested repeaters need no $parent chain', () => {
    const result = run(
      [
        {
          id: 'outer',
          type: 'repeater',
          as: 'order',
          source: path('orders'),
          children: [
            {
              id: 'inner',
              type: 'repeater',
              as: 'line',
              source: path('lines'),
              children: [text('row', path('$as.order.id'), '/', path('$as.line.sku'))],
            },
          ],
        },
      ],
      orders,
    );
    expect(result.diagnostics).toEqual([]);
    expect(bodyOf(result).map((node) => textOf(node))).toEqual(['A/a1', 'A/a2', 'B/b1']);
  });
  it('reaches an alias from a table cell and from an aggregate inside the repeater', () => {
    const result = run(
      [
        {
          id: 'outer',
          type: 'repeater',
          as: 'order',
          source: path('orders'),
          children: [
            {
              id: 'tb',
              type: 'table',
              source: path('lines'),
              columns: [
                {
                  id: 'c',
                  header: 'C',
                  cell: { fn: 'concat', args: [path('$as.order.id'), '-', path('sku')] },
                },
              ],
            },
            text('n', { fn: 'count', args: [path('lines')], of: path('$as.order.id') }),
          ],
        },
      ],
      orders,
    );
    expect(result.diagnostics).toEqual([]);
    const body = bodyOf(result);
    const first = body[0];
    if (first?.kind !== 'table') throw new Error('not a table');
    expect(first.rows.map((row) => row.cells[0]?.text)).toEqual(['A-a1', 'A-a2']);
    expect(textOf(body[1])).toBe('2');
  });
  it('lets an inner alias shadow an outer alias of the same name', () => {
    const result = run(
      [
        {
          id: 'outer',
          type: 'repeater',
          as: 'x',
          source: path('orders'),
          children: [
            {
              id: 'inner',
              type: 'repeater',
              as: 'x',
              source: path('lines'),
              children: [text('t', path('$as.x.sku'))],
            },
          ],
        },
      ],
      orders,
    );
    expect(bodyOf(result).map((node) => textOf(node))).toEqual(['a1', 'a2', 'b1']);
  });
  it('rejects an alias that no enclosing repeater declares', () => {
    const result = run(
      [
        {
          id: 'outer',
          type: 'repeater',
          source: path('orders'),
          children: [text('t', path('$as.order.id'))],
        },
        text('outside', path('$as.order.id')),
      ],
      orders,
    );
    const codes = result.diagnostics.map((d) => `${d.code}@${d.path}`);
    expect(codes).toContain('SCOPE_VIOLATION@/body/0/children/0/content/0');
    expect(codes).toContain('SCOPE_VIOLATION@/body/1/content/0');
  });
  it('does not make an alias visible in the empty block or in a sibling', () => {
    const result = run(
      [
        {
          id: 'r',
          type: 'repeater',
          as: 'item',
          source: path('missing'),
          children: [text('in', path('$as.item'))],
          empty: [text('empty', path('$as.item'))],
        },
      ],
      orders,
    );
    expect(result.diagnostics.map((d) => `${d.code}@${d.path}`)).toContain(
      'SCOPE_VIOLATION@/body/0/empty/0/content/0',
    );
  });
});

describe('repeaters', () => {
  const data = {
    orders: [
      {
        id: 'o1',
        lines: [
          { sku: 'a', parts: [1, 2] },
          { sku: 'b', parts: [] },
        ],
      },
      { id: 'o2', lines: [] },
    ],
  };
  it('repeats children per row with index, count, rows and parent chains three levels deep', () => {
    const body = [
      {
        id: 'r1',
        type: 'repeater',
        source: path('orders'),
        children: [
          text(
            'o',
            path('id'),
            ' #',
            path('$index'),
            '/',
            path('$count'),
            ' ',
            path('$root.orders[0].id'),
          ),
          {
            id: 'r2',
            type: 'repeater',
            source: path('lines'),
            children: [
              text('l', path('sku'), ' of ', path('$parent.id'), ' ', path('$index')),
              {
                id: 'r3',
                type: 'repeater',
                source: path('$parent.lines[0].parts'),
                children: [
                  text(
                    'p',
                    path('$parent.sku'),
                    '-',
                    path('$parent.$parent.id'),
                    '-',
                    path('$index'),
                  ),
                ],
              },
            ],
          },
        ],
      },
    ];
    const nodes = bodyOf(run(body, data));
    expect(nodes.map((n) => [n.id, n.kind === 'text' ? textOf(n) : ''])).toEqual([
      ['o#0', 'o1 #0/2 o1'],
      ['l#0#0', 'a of o1 0'],
      ['p#0#0#0', 'a-o1-0'],
      ['p#0#0#1', 'a-o1-1'],
      ['l#0#1', 'b of o1 1'],
      ['p#0#1#0', 'b-o1-0'],
      ['p#0#1#1', 'b-o1-1'],
      ['o#1', 'o2 #1/2 o1'],
    ]);
    const ids = idsOf(nodes);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('renders the empty content for no rows, a missing source or a wrong type', () => {
    const body = [
      {
        id: 'r',
        type: 'repeater',
        source: path('rows'),
        children: [text('row', 'x')],
        empty: [text('none', 'nothing')],
      },
    ];
    for (const data of [{ rows: [] }, {}, { rows: null }, { rows: 'x' }]) {
      expect(bodyOf(run(body, data)).map((n) => n.id)).toEqual(['none']);
    }
    expect(
      bodyOf(
        run([{ id: 'r', type: 'repeater', source: path('rows'), children: [text('row', 'x')] }], {
          rows: [],
        }),
      ),
    ).toEqual([]);
  });
  it('enforces the row limit', () => {
    const result = compile({
      template: template([
        { id: 'r', type: 'repeater', source: path('rows'), children: [text('row', 'x')] },
      ]),
      data: { rows: [1, 2, 3, 4] },
      limits: { ...limitsWith({ maxRepeaterRows: 3 }) },
    });
    expect(result.diagnostics.some((d) => d.code === 'LIMIT_EXCEEDED')).toBe(true);
    expect(result.ok).toBe(false);
  });
});

import { normalizeLimits } from '../limits.js';
function limitsWith(overrides: Record<string, number>) {
  return normalizeLimits(overrides).limits;
}

describe('tables', () => {
  const rows = [
    { name: 'Pen', qty: 2, price: 1.5 },
    { name: 'Book', qty: 1, price: 12 },
  ];
  const table = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    id: 't',
    type: 'table',
    source: path('rows'),
    columns: [
      { id: 'name', header: 'Item', cell: path('name') },
      {
        id: 'qty',
        header: 'Qty',
        cell: path('qty'),
        align: 'end',
        width: { mode: 'fixed', value: 20 },
      },
      {
        id: 'total',
        header: 'Total',
        cell: { fn: 'mul', args: [path('qty'), path('price')] },
        visible: { fn: 'gt', args: [{ fn: 'count', args: [path('$rows')] }, 1] },
      },
    ],
    footer: [
      {
        cells: [
          { text: 'Sum', span: 2 },
          {
            expr: {
              fn: 'sum',
              args: [path('$rows')],
              of: { fn: 'mul', args: [path('qty'), path('price')] },
            },
          },
        ],
      },
    ],
    ...extra,
  });
  const tableOf = (result: ReturnType<typeof compile>): RdtTable => {
    const node = bodyOf(result)[0];
    if (node?.kind !== 'table') throw new Error('not a table');
    return node;
  };
  it('binds rows, cells, columns and footer aggregates', () => {
    const node = tableOf(run([table()], { rows }));
    expect(node.columns.map((c) => c.id)).toEqual(['name', 'qty', 'total']);
    expect(node.columns[1]).toMatchObject({
      header: 'Qty',
      align: 'end',
      width: { mode: 'fixed', value: 20 },
    });
    expect(node.rows.map((r) => r.cells.map((c) => c.text))).toEqual([
      ['Pen', '2', '3'],
      ['Book', '1', '12'],
    ]);
    expect(node.rows[0]?.cells[0]).toEqual({ text: 'Pen', bound: true });
    expect(node.footer).toEqual([
      {
        cells: [
          { text: 'Sum', bound: false, span: 2 },
          { text: '15', bound: true, span: 1 },
        ],
      },
    ]);
    expect(node).toMatchObject({ repeatHeader: true, zebra: false, rowBreak: 'avoid' });
  });
  it('hides a column and fits footer spans to the visible columns', () => {
    const node = tableOf(run([table()], { rows: [rows[0]] }));
    expect(node.columns.map((c) => c.id)).toEqual(['name', 'qty']);
    expect(node.rows[0]?.cells).toHaveLength(2);
    expect(node.footer[0]?.cells.map((c) => c.span)).toEqual([2]);
  });
  it('handles the three empty-state modes', () => {
    expect(bodyOf(run([table({ emptyState: { mode: 'hide' } })], { rows: [] }))).toEqual([]);
    const message = tableOf(
      run([table({ emptyState: { mode: 'message', text: 'No items' } })], { rows: [] }),
    );
    expect(message).toMatchObject({ emptyText: 'No items', rows: [] });
    const header = tableOf(run([table({ emptyState: { mode: 'showHeader' } })], { rows: [] }));
    expect(header.rows).toEqual([]);
    expect(header.columns.length).toBeGreaterThan(0);
    expect(header.emptyText).toBeUndefined();
    expect(tableOf(run([table()], {})).rows).toEqual([]);
  });
  it('supports options and nested scope inside cells', () => {
    const node = tableOf(
      run([table({ zebra: true, repeatHeader: false, rowBreak: 'auto' })], { rows }),
    );
    expect(node).toMatchObject({ zebra: true, repeatHeader: false, rowBreak: 'auto' });
    const withParent = tableOf(
      run(
        [
          {
            id: 'tt',
            type: 'table',
            source: path('rows'),
            columns: [
              {
                id: 'c',
                header: 'C',
                cell: {
                  fn: 'concat',
                  args: [path('name'), '/', path('$parent.title'), '/', path('$index')],
                },
              },
            ],
          },
        ],
        { rows, title: 'T' },
      ),
    );
    expect(withParent.rows.map((r) => r.cells[0]?.text)).toEqual(['Pen/T/0', 'Book/T/1']);
  });
});

describe('components', () => {
  const card = template([
    {
      id: 'box',
      type: 'stack',
      style: { color: '#123456' },
      children: [
        text('title', path('$props.title', 'untitled'), ' | ', path('label')),
        { id: 'main', type: 'slot', slot: 'main' },
      ],
    },
  ]);
  it('evaluates props in the caller scope and gives slot content the caller props', () => {
    const wrap = template(
      [
        {
          id: 'inner',
          type: 'component',
          ref: 'card@1.0.0',
          style: { color: '#999999' },
          width: 50,
          props: { title: path('$props.heading') },
          slots: {
            main: [text('slotted', 'slot:', path('$props.heading'), ':', path('$root.label'))],
          },
        },
      ],
      { imports: [{ alias: 'card', ref: 'card@1.0.0' }] },
    );
    const both: ComponentStore = {
      get: (name, version) => {
        if (name === 'card' && version === '1.0.0') return { template: card };
        if (name === 'wrap' && version === '1.0.0') return { template: wrap };
        return undefined;
      },
    };
    const outer = template(
      [
        {
          id: 'rep',
          type: 'repeater',
          source: path('items'),
          children: [
            { id: 'w', type: 'component', ref: 'wrap@1.0.0', props: { heading: path('name') } },
          ],
        },
      ],
      { imports: [{ alias: 'wrap', ref: 'wrap@1.0.0' }] },
    );
    const result = compile({
      template: outer,
      data: { label: 'L', items: [{ name: 'A' }, { name: 'B' }] },
      config: blank,
      components: both,
    });
    expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    const flat = (node: RdtNode): string[] =>
      node.kind === 'text'
        ? [`${node.id}=${textOf(node)}`]
        : 'children' in node
          ? node.children.flatMap(flat)
          : [];
    const nodes = bodyOf(result);
    expect(nodes.flatMap(flat)).toEqual([
      'w:inner:title#0=A | ',
      'w:slotted#0=slot:A:L',
      'w:inner:title#1=B | ',
      'w:slotted#1=slot:B:L',
    ]);
    const wrapper = nodes[0];
    expect(wrapper).toMatchObject({ kind: 'stack', id: 'w#0' });
    const inner = wrapper && 'children' in wrapper ? wrapper.children[0] : undefined;
    expect(inner).toMatchObject({ kind: 'stack', id: 'w:inner#0', width: 50 });
    expect(inner?.style.color).toBe('#999999');
  });
  it('reports a missing component and continues', () => {
    const outer = template(
      [{ id: 'c', type: 'component', ref: 'gone@1.0.0' }, text('t', 'after')],
      { imports: [{ alias: 'g', ref: 'gone@1.0.0' }] },
    );
    const result = compile({ template: outer, data: {} });
    expect(result.ok).toBe(false);
    expect(bodyOf(result).map((n) => n.id)).toEqual(['t']);
  });
});

describe('determinism and purity', () => {
  const body = [
    text('t', path('a')),
    { id: 'r', type: 'repeater', source: path('rows'), children: [text('x', path('$index'))] },
  ];
  const data = { a: 'v', rows: [1, 2, 3] };
  it('is byte-identical across 100 compiles and leaves frozen inputs untouched', () => {
    const input = deepFreeze(template(body));
    const frozenData = deepFreeze(structuredCopy(data));
    const outputs = new Set<string>();
    for (let i = 0; i < 100; i += 1) {
      const result = compile({ template: input, data: frozenData });
      outputs.add(JSON.stringify(canonicalize(result.tree)));
    }
    expect(outputs.size).toBe(1);
  });
  it('produces serializable JSON with no leftover constructs', () => {
    const tree = compile({ template: template(body), data }).tree;
    const json = JSON.stringify(tree);
    expect(JSON.parse(json)).toEqual(tree);
    for (const forbidden of [
      '"source"',
      '"slot"',
      '"componentScope"',
      '"repeater"',
      '"when"',
      '"styleWhen"',
      '"content"',
    ]) {
      expect(json).not.toContain(forbidden);
    }
  });
  it('bounds output with the node budget', () => {
    const result = compile({
      template: template([
        {
          id: 'r',
          type: 'repeater',
          source: path('rows'),
          children: [text('x', 'y'), text('y', 'z'), text('z', 'w')],
        },
      ]),
      data: { rows: Array.from({ length: 50 }, () => 1) },
      limits: limitsWith({ maxJsonNodes: 100 }),
    });
    expect(result.diagnostics.filter((d) => d.code === 'LIMIT_EXCEEDED')).toHaveLength(1);
    expect(bodyOf(result).length).toBeLessThanOrEqual(100);
  });
  it('never throws for generated templates and arbitrary data', () => {
    fc.assert(
      fc.property(templateArbitrary, fc.jsonValue(), (generated, anyData) => {
        const result = compile({ template: generated, data: anyData });
        expect(Array.isArray(result.diagnostics)).toBe(true);
        if (result.tree !== undefined) JSON.stringify(result.tree);
      }),
      { numRuns: 150 },
    );
  });
  it('never throws for hostile data and templates', () => {
    const hostile: unknown = JSON.parse(
      '{"__proto__":{"x":1},"constructor":{"a":1},"rows":[{"__proto__":2}]}',
    );
    const result = compile({
      template: template([text('t', path('constructor.a'), path('rows[0].__proto__'))]),
      data: hostile,
    });
    expect(result.diagnostics.some((d) => d.code === 'UNSAFE_PATH')).toBe(true);
    expect(Object.hasOwn(Object.prototype, 'x')).toBe(false);
    for (const input of [null, 1, 'x', [], { schemaVersion: 1 }]) {
      expect(compile({ template: input, data: {} }).tree).toBeUndefined();
    }
  });
});
