import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Diagnostic } from '../diagnostics.js';
import { normalizeLimits } from '../limits.js';
import { createRegistry } from '../registry/registry.js';
import { templateArbitrary } from '../template.arbitrary.fixture.js';
import type { Template } from '../template/types.js';
import { validateTemplateSemantics } from './semantic.js';
import { validateTemplate } from './template.js';

const text = (id: string, ...content: unknown[]): Record<string, unknown> => ({
  id,
  type: 'text',
  content,
});
const template = (body: unknown[], extra: Record<string, unknown> = {}): unknown => ({
  schemaVersion: '1.0.0',
  body,
  ...extra,
});

function run(
  input: unknown,
  options: Parameters<typeof validateTemplate>[1] = {},
): readonly Diagnostic[] {
  return validateTemplate(input, options).diagnostics;
}
const codes = (diagnostics: readonly Diagnostic[]): string[] =>
  diagnostics.map((d) => `${d.code}@${d.path}`);

describe('ids and imports', () => {
  it('accepts a clean template', () => {
    const result = validateTemplate(template([text('a', 'x', { path: 'name' })]));
    expect(result.valid).toBe(true);
    expect(result.diagnostics).toEqual([]);
    expect(result.template?.body).toHaveLength(1);
  });
  it('reports duplicate ids at the second occurrence naming the first', () => {
    const body = [text('a'), { id: 'g', type: 'stack', children: [text('a'), text('b')] }];
    const diagnostics = run(template(body));
    expect(codes(diagnostics)).toEqual(['DUPLICATE_ID@/body/1/children/0/id']);
    expect(diagnostics[0]?.message).toBe('node id "a" is already used at /body/0');
  });
  it('reports a duplicate page region id naming the first', () => {
    const input = template([text('a')], {
      page: {
        regions: [
          { id: 'r', slot: 'footer', show: 'odd', height: 10, children: [] },
          { id: 'r', slot: 'footer', show: 'even', height: 10, children: [] },
        ],
      },
    });
    const diagnostics = run(input);
    expect(codes(diagnostics)).toEqual(['DUPLICATE_ID@/page/regions/1/id']);
    expect(diagnostics[0]?.message).toBe('page region id "r" is already used at /page/regions/0');
  });
  it('checks ids across header, footer, body and component slots', () => {
    const input = template(
      [{ id: 'c', type: 'component', ref: 'card@1.0.0', slots: { main: [text('x')] } }, text('x')],
      {
        imports: [{ alias: 'card', ref: 'card@1.0.0' }],
        page: { header: { height: 20, children: [text('x')] } },
      },
    );
    expect(codes(run(input)).filter((c) => c.startsWith('DUPLICATE_ID'))).toHaveLength(2);
  });
  it('reports duplicate import aliases and unused imports', () => {
    const input = template([text('a')], {
      imports: [
        { alias: 'card', ref: 'card@1.0.0' },
        { alias: 'card', ref: 'other@1.0.0' },
      ],
    });
    const diagnostics = run(input);
    expect(codes(diagnostics)).toEqual([
      'DUPLICATE_ID@/imports/1',
      'UNUSED_IMPORT@/imports/0',
      'UNUSED_IMPORT@/imports/1',
    ]);
    expect(diagnostics[0]?.message).toBe('import alias "card" is already used at /imports/0');
    expect(validateTemplate(input).valid).toBe(false);
  });
});

describe('types and components', () => {
  it('requires a component node to match an import', () => {
    const input = template([{ id: 'c', type: 'component', ref: 'card@1.0.0' }]);
    expect(codes(run(input))).toEqual(['UNKNOWN_COMPONENT@/body/0/ref']);
    const imported = template([{ id: 'c', type: 'component', ref: 'card@1.0.0' }], {
      imports: [{ alias: 'card', ref: 'card@1.0.0' }],
    });
    expect(run(imported)).toEqual([]);
  });
  it('reports a node type with no registry definition', () => {
    const registry = createRegistry();
    const diagnostics = run(template([text('a')]), { registry });
    expect(codes(diagnostics)).toEqual(['UNKNOWN_COMPONENT@/body/0/type']);
  });
});

describe('expressions', () => {
  it('forwards parse diagnostics with exact pointers from every expression site', () => {
    const bad = { fn: 'nope', args: [] };
    const input = template([
      { ...text('a', bad), when: bad, styleWhen: [{ when: bad, style: { color: '#fff' } }] },
      { id: 'r', type: 'repeater', source: bad, children: [] },
      { id: 'q', type: 'qr', value: bad },
      {
        id: 't',
        type: 'table',
        source: bad,
        columns: [{ id: 'c1', header: 'H', cell: bad, visible: bad }],
        footer: [{ cells: [{ expr: bad }] }],
      },
    ]);
    const pointers = run(input)
      .filter((d) => d.code === 'UNKNOWN_FUNCTION')
      .map((d) => d.path)
      .sort();
    expect(pointers).toEqual(
      [
        '/body/0/content/0/fn',
        '/body/0/when/fn',
        '/body/0/styleWhen/0/when/fn',
        '/body/1/source/fn',
        '/body/2/value/fn',
        '/body/3/source/fn',
        '/body/3/columns/0/cell/fn',
        '/body/3/columns/0/visible/fn',
        '/body/3/footer/0/cells/0/expr/fn',
      ].sort(),
    );
  });
  it('warns about a literal formatter name the registry lacks', () => {
    const input = template([text('a', { fn: 'format', args: ['money', { path: 'x' }] })]);
    expect(run(input)).toEqual([]);
    const known = new Map<string, unknown>([['date', 1]]);
    const diagnostics = run(input, { formatters: known });
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({ code: 'UNKNOWN_FORMATTER', severity: 'warning' });
    expect(validateTemplate(input, { formatters: known }).valid).toBe(true);
    const ok = template([text('a', { fn: 'format', args: ['date', { path: 'x' }] })]);
    expect(run(ok, { formatters: known })).toEqual([]);
  });
});

describe('scope use', () => {
  const scoped = (...content: unknown[]) =>
    template([
      text('top', ...content),
      {
        id: 'rep',
        type: 'repeater',
        source: { path: 'items' },
        children: [
          text('inner', ...content),
          {
            id: 'rep2',
            type: 'repeater',
            source: { path: 'parts' },
            children: [
              text('deep', { path: '$parent.$parent.name' }, { path: '$parent.$parent.$parent.x' }),
            ],
          },
        ],
        empty: [text('none', { path: '$index' })],
      },
    ]);
  it('allows item scope inside repeaters and rejects it outside', () => {
    const diagnostics = run(
      scoped({ path: '$index' }, { path: '$count' }, { path: '$rows' }, { path: '$parent.name' }),
    );
    expect(codes(diagnostics)).toEqual([
      'SCOPE_VIOLATION@/body/0/content/0',
      'SCOPE_VIOLATION@/body/0/content/1',
      'SCOPE_VIOLATION@/body/0/content/2',
      'SCOPE_VIOLATION@/body/0/content/3',
      'SCOPE_VIOLATION@/body/1/empty/0/content/0',
      'SCOPE_VIOLATION@/body/1/children/1/children/0/content/1',
    ]);
  });
  it('allows a parent chain as deep as the nesting', () => {
    expect(run(scoped({ path: 'name' }, { path: '$root.title' }))).toEqual([
      expect.objectContaining({ code: 'SCOPE_VIOLATION', path: '/body/1/empty/0/content/0' }),
      expect.objectContaining({
        code: 'SCOPE_VIOLATION',
        path: '/body/1/children/1/children/0/content/1',
      }),
    ]);
  });
  it('rejects $props unless allowed', () => {
    const input = template([text('a', { path: '$props.title' })]);
    expect(codes(run(input))).toEqual(['SCOPE_VIOLATION@/body/0/content/0']);
    expect(run(input, { allowProps: true })).toEqual([]);
  });
  it('gives table cells row scope and footers rows without an index', () => {
    const input = template([
      {
        id: 't',
        type: 'table',
        source: { path: 'items' },
        columns: [
          { id: 'n', header: 'N', cell: { path: '$index' }, visible: { path: '$rows' } },
          { id: 'p', header: 'P', cell: { path: '$parent.x' } },
        ],
        footer: [
          {
            cells: [
              { expr: { fn: 'sum', args: [{ path: '$rows' }], of: { path: 'price' } } },
              { expr: { path: '$count' } },
            ],
          },
          { cells: [{ expr: { path: '$index' } }] },
        ],
      },
    ]);
    expect(codes(run(input))).toEqual(['SCOPE_VIOLATION@/body/0/footer/1/cells/0/expr']);
  });
  it('treats the per-item expression of an aggregate as an item scope', () => {
    const input = template([
      text(
        'a',
        { fn: 'sum', args: [{ path: 'items' }], of: { path: '$index' } },
        { path: '$index' },
      ),
    ]);
    expect(codes(run(input))).toEqual(['SCOPE_VIOLATION@/body/0/content/1']);
  });
  it('checks fallbacks too', () => {
    const input = template([text('a', { path: 'x', fallback: { path: '$index' } })]);
    expect(codes(run(input))).toEqual(['SCOPE_VIOLATION@/body/0/content/0/fallback']);
  });
});

describe('frames', () => {
  const frame = { x: 1, y: 2 };
  it('allows frames on direct children of fixed and flags others', () => {
    const input = template([
      {
        id: 'f',
        type: 'fixed',
        size: { w: 100, h: 100 },
        children: [
          { ...text('in', 'a'), frame },
          text('bare', 'b'),
          { id: 's', type: 'stack', frame, children: [{ ...text('nested', 'c'), frame }] },
        ],
      },
      { ...text('out', 'd'), frame },
    ]);
    const diagnostics = run(input);
    expect(
      diagnostics.filter((d) => d.severity === 'error').map((d) => `${d.code}@${d.path}`),
    ).toEqual([
      'FRAME_OUTSIDE_FIXED@/body/0/children/2/children/0/frame',
      'FRAME_OUTSIDE_FIXED@/body/1/frame',
    ]);
    expect(
      diagnostics.filter((d) => d.severity === 'warning').map((d) => `${d.code}@${d.path}`),
    ).toEqual(['FRAME_MISSING@/body/0/children/1']);
  });
});

describe('tables', () => {
  const table = (extra: Record<string, unknown>) =>
    template([{ id: 't', type: 'table', source: { path: 'rows' }, ...extra }]);
  it('rejects duplicate column ids, wide percent totals and long footer spans', () => {
    const input = table({
      columns: [
        { id: 'a', header: 'A', width: { mode: 'percent', value: 60 } },
        { id: 'a', header: 'B', width: { mode: 'percent', value: 50 } },
      ],
      footer: [{ cells: [{ text: 'x', span: 2 }, { text: 'y' }] }],
    });
    const diagnostics = run(input);
    expect(codes(diagnostics)).toEqual([
      'INVALID_TABLE@/body/0/columns/1/id',
      'INVALID_TABLE@/body/0/columns',
      'INVALID_TABLE@/body/0/footer/0/cells',
    ]);
    expect(diagnostics[0]?.message).toBe('column id "a" repeats column 0');
  });
  it('warns about empty footer cells and accepts a consistent table', () => {
    const empty = table({ columns: [{ id: 'a', header: 'A' }], footer: [{ cells: [{}] }] });
    const diagnostics = run(empty);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({ code: 'INVALID_TABLE', severity: 'warning' });
    const fine = table({
      columns: [
        { id: 'a', header: 'A', width: { mode: 'percent', value: 40 } },
        { id: 'b', header: 'B', width: { mode: 'percent', value: 60 } },
      ],
      footer: [{ cells: [{ text: 'Total', span: 2 }] }],
    });
    expect(run(fine)).toEqual([]);
  });
});

describe('field lists', () => {
  const fieldList = (extra: Record<string, unknown>) =>
    template([{ id: 'fl', type: 'fieldList', ...extra }]);
  it('rejects duplicate item ids', () => {
    const input = fieldList({
      items: [
        { id: 'a', label: ['A'], value: 'x' },
        { id: 'a', label: ['B'], value: 'y' },
      ],
    });
    const diagnostics = run(input);
    expect(codes(diagnostics)).toEqual(['DUPLICATE_ID@/body/0/items/1/id']);
    expect(diagnostics[0]?.message).toBe('field list item id "a" repeats item 0');
  });
  it('checks label and value expressions for scope violations', () => {
    const input = fieldList({
      items: [{ id: 'a', label: [{ path: '$rows' }], value: { path: '$index' } }],
    });
    const diagnostics = run(input);
    expect(codes(diagnostics)).toEqual([
      'SCOPE_VIOLATION@/body/0/items/0/label/0',
      'SCOPE_VIOLATION@/body/0/items/0/value',
    ]);
  });
  it('accepts a consistent field list', () => {
    const input = fieldList({
      items: [
        { id: 'a', label: ['Patient'], value: { path: 'patient.name' } },
        { id: 'b', label: ['MRN'], value: { path: 'patient.mrn' }, span: 2 },
      ],
      columns: 2,
    });
    expect(run(input)).toEqual([]);
  });
});

describe('images', () => {
  const image = (src: unknown) => template([{ id: 'i', type: 'image', src }]);
  it('accepts a literal asset reference and a literal https address', () => {
    expect(run(image('asset:logos/main.png'))).toEqual([]);
    expect(run(image('https://cdn.example.com/a/b.png?v=1'))).toEqual([]);
  });
  it('rejects a literal source that is not an asset reference or an https address', () => {
    for (const bad of ['javascript:alert(1)', 'http://example.com/a.png', '', 42, true, null]) {
      const diagnostics = run(image(bad));
      expect(codes(diagnostics), JSON.stringify(bad)).toEqual(['ASSET_REJECTED@/body/0/src']);
    }
  });
  it('does not statically reject a bound source, even one that looks unlikely', () => {
    expect(run(image({ path: 'patient.photoAssetId' }))).toEqual([]);
    expect(run(image({ fn: 'concat', args: ['asset:logos/', { path: 'tenant.id' }] }))).toEqual([]);
  });
  it('still checks a bound source expression for scope violations', () => {
    const diagnostics = run(image({ path: '$rows' }));
    expect(codes(diagnostics)).toEqual(['SCOPE_VIOLATION@/body/0/src']);
  });
});

describe('styled text runs', () => {
  it('accepts a mix of bare and wrapped segments', () => {
    const input = template([
      text('t', 'Result: ', { text: { path: 'lab.value' }, style: { fontWeight: 'bold' } }),
    ]);
    expect(run(input)).toEqual([]);
  });
  it('points a scope violation inside a wrapped run at its own text, not the wrapper', () => {
    const input = template([text('t', { text: { path: '$rows' }, style: { fontWeight: 'bold' } })]);
    expect(codes(run(input))).toEqual(['SCOPE_VIOLATION@/body/0/content/0/text']);
  });
  it('checks a wrapped run inside a field list label the same way', () => {
    const input = template([
      {
        id: 'fl',
        type: 'fieldList',
        items: [
          {
            id: 'a',
            label: [{ text: { path: '$rows' }, style: { fontWeight: 'bold' } }],
            value: 'x',
          },
        ],
      },
    ]);
    expect(codes(run(input))).toEqual(['SCOPE_VIOLATION@/body/0/items/0/label/0/text']);
  });
});

describe('checkboxes', () => {
  const checkbox = (checked: unknown) => template([{ id: 'c', type: 'checkbox', checked }]);
  it('accepts a literal and a bound checked expression', () => {
    expect(run(checkbox(true))).toEqual([]);
    expect(run(checkbox(false))).toEqual([]);
    expect(run(checkbox({ path: 'lab.abnormal' }))).toEqual([]);
  });
  it('checks checked for scope violations', () => {
    const diagnostics = run(checkbox({ path: '$rows' }));
    expect(codes(diagnostics)).toEqual(['SCOPE_VIOLATION@/body/0/checked']);
  });
});

describe('icons', () => {
  it('accepts a minimal and a fully specified icon node', () => {
    expect(run(template([{ id: 'i', type: 'icon', name: 'check' }]))).toEqual([]);
    expect(
      run(
        template([
          {
            id: 'i',
            type: 'icon',
            name: 'alert',
            size: 8,
            color: '#ff0000',
            strokeWidth: 1,
            alt: 'Warning',
            mirror: 'never',
          },
        ]),
      ),
    ).toEqual([]);
  });
});

describe('watermark', () => {
  const withWatermark = (watermark: Record<string, unknown>) =>
    template([text('a', 'x')], { page: { watermark } });
  it('accepts literal and styled watermark text', () => {
    expect(run(withWatermark({ text: ['DRAFT'] }))).toEqual([]);
    expect(
      run(withWatermark({ text: [{ text: 'DRAFT', style: { fontWeight: 'bold' } }] })),
    ).toEqual([]);
    expect(run(withWatermark({ text: [{ path: 'status' }], opacity: 0.2, rotate: -45 }))).toEqual(
      [],
    );
  });
  it('checks watermark text for scope violations, pointing at a styled run text', () => {
    expect(codes(run(withWatermark({ text: [{ path: '$rows' }] })))).toEqual([
      'SCOPE_VIOLATION@/page/watermark/text/0',
    ]);
    expect(
      codes(run(withWatermark({ text: [{ text: { path: '$rows' }, style: { opacity: 0.5 } }] }))),
    ).toEqual(['SCOPE_VIOLATION@/page/watermark/text/0/text']);
  });
});

describe('styles', () => {
  it('warns about an undefined named style', () => {
    const input = template([{ ...text('a', 'x'), styleRef: 'body' }], {
      styles: { other: { color: '#000' } },
    });
    const diagnostics = run(input);
    expect(codes(diagnostics)).toEqual(['UNKNOWN_STYLE@/body/0/styleRef']);
    expect(validateTemplate(input).valid).toBe(true);
    expect(
      run(template([{ ...text('a', 'x'), styleRef: 'body' }], { styles: { body: {} } })),
    ).toEqual([]);
  });
  it('does not resolve inherited names as styles', () => {
    const input = template([{ ...text('a', 'x'), styleRef: 'constructor' }]);
    expect(codes(run(input))).toEqual(['UNKNOWN_STYLE@/body/0/styleRef']);
  });
});

describe('combined validation', () => {
  it('stops at structural errors and returns no template', () => {
    const result = validateTemplate({ schemaVersion: '1.0.0', body: [{ id: 'a', type: 'bogus' }] });
    expect(result.valid).toBe(false);
    expect(result.template).toBeUndefined();
    expect(result.diagnostics.every((d) => d.code === 'SCHEMA_VIOLATION')).toBe(true);
  });
  it('returns the typed template when only warnings exist', () => {
    const result = validateTemplate(template([{ ...text('a', 'x'), styleRef: 'missing' }]));
    expect(result.valid).toBe(true);
    expect(result.template).toBeDefined();
    expect(result.diagnostics).toHaveLength(1);
  });
  it('caps the diagnostics it reports', () => {
    const limits = normalizeLimits({ maxDiagnostics: 5 }).limits;
    const body = Array.from({ length: 50 }, () => text('same'));
    const result = validateTemplate(template(body), { limits });
    expect(result.diagnostics.length).toBeLessThanOrEqual(6);
    expect(result.diagnostics.at(-1)?.code).toBe('DIAGNOSTICS_TRUNCATED');
  });
});

describe('robustness', () => {
  it('never throws on generated templates and points inside the template', () => {
    fc.assert(
      fc.property(templateArbitrary, (generated: Template) => {
        const diagnostics = validateTemplateSemantics(generated);
        for (const diagnostic of diagnostics) {
          expect(diagnostic.path === '' || diagnostic.path.startsWith('/')).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });
  it('handles a very deep tree without recursion', () => {
    let node: Record<string, unknown> = text('leaf', 'x');
    for (let i = 0; i < 40; i += 1) node = { id: `s${String(i)}`, type: 'stack', children: [node] };
    expect(run(template([node]))).toEqual([]);
  });
});
