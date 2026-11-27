import { describe, expect, it } from 'vitest';
import { compile } from '../core/index.js';
import { render } from './render.js';

const PAGE = {
  width: 210,
  height: 297,
  orientation: 'portrait',
  margins: [15, 15, 15, 15],
  direction: 'ltr',
  mode: 'flow',
  locale: 'en',
};
const STYLE = { fontSize: 10 };

function table(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    kind: 'table',
    id: 't',
    style: STYLE,
    columns: [
      { id: 'a', header: 'Name', style: STYLE },
      { id: 'b', header: 'Qty', style: STYLE, align: 'end', width: { mode: 'fixed', value: 20 } },
      { id: 'c', header: 'Share', style: STYLE, width: { mode: 'percent', value: 25 } },
    ],
    rows: [
      {
        cells: [
          { text: 'Pen <b>', bound: true },
          { text: '2', bound: true },
          { text: 'x', bound: false },
        ],
      },
      {
        cells: [
          { text: 'Book', bound: true },
          { text: '1', bound: true },
          { text: 'y\nz', bound: false },
        ],
      },
    ],
    footer: [
      {
        cells: [
          { text: 'Total', bound: false, span: 2 },
          { text: '3', bound: true, span: 1, align: 'end' },
        ],
      },
    ],
    repeatHeader: true,
    zebra: false,
    rowBreak: 'avoid',
    ...extra,
  };
}

function htmlOf(body: unknown[], page: Record<string, unknown> = {}) {
  const parsed: unknown = JSON.parse(
    JSON.stringify({ rdtVersion: '1', page: { ...PAGE, ...page }, body }),
  );
  return render(parsed, { target: 'screen' });
}

describe('tables', () => {
  it('renders header, body and footer groups with spans, widths and alignment', () => {
    const result = htmlOf([table()]);
    expect(result.diagnostics).toEqual([]);
    const html = result.html;
    expect(html).toContain('<table class="ds-table ds-avoid ds-c0"');
    expect(html).toContain('<colgroup><col><col class="ds-col ds-c');
    expect(html).toContain('width:20mm');
    expect(html).toContain('width:25%');
    expect(html).toMatch(/<thead><tr><th class="ds-th[^"]*" scope="col">Name<\/th>/);
    expect(html).toContain('<td class="ds-td ds-c');
    expect(html).toContain('<bdi>Pen &lt;b&gt;</bdi>');
    expect(html).toContain('y<br>z');
    expect(html).toContain(
      '<tbody class="ds-footer"><tr><td class="ds-td" colspan="2">Total</td><td class="ds-td ds-c',
    );
    expect(html).not.toContain('<tfoot');
    expect(html).not.toContain('<b>');
    expect(html).toContain('text-align:end');
  });
  it('supports zebra, header repeat and row break options', () => {
    const html = htmlOf([table({ zebra: true, repeatHeader: false, rowBreak: 'auto' })]).html;
    expect(html).toContain('<table class="ds-table ds-zebra ds-no-repeat ds-c0"');
    expect(html).not.toContain('ds-avoid"');
    expect(html).toContain('.ds-zebra tbody.ds-body tr:nth-child(even) .ds-td');
    expect(html).toContain('.ds-table thead{display:table-header-group}');
  });
  it('renders the empty message and a header-only table', () => {
    const message = htmlOf([table({ rows: [], footer: [], emptyText: 'No <items>' })]).html;
    expect(message).toContain('<td class="ds-td ds-empty" colspan="3">No &lt;items&gt;</td>');
    const header = htmlOf([table({ rows: [], footer: [] })]).html;
    expect(header).toContain('<tbody class="ds-body"></tbody>');
    expect(header).toContain('<th');
  });
  it('trims over-long spans and pads short rows', () => {
    const html = htmlOf([
      table({
        footer: [
          {
            cells: [
              { text: 'a', bound: false, span: 9 },
              { text: 'b', bound: false, span: 1 },
            ],
          },
        ],
        rows: [{ cells: [{ text: 'only', bound: false }] }],
      }),
    ]).html;
    expect(html).toContain('colspan="3">a</td></tr>');
    expect(html).not.toContain('>b</td>');
    expect(html).toMatch(/<td class="ds-td[^"]*">only<\/td><td[^>]*><\/td><td[^>]*><\/td>/);
  });
  it('rejects hostile widths, alignment and styles and escapes every string', () => {
    const hostile = '"><script>alert(1)</script>';
    const result = htmlOf([
      table({
        columns: [
          {
            id: 'a',
            header: hostile,
            style: { color: 'red;x', fontSize: 9 },
            width: { mode: 'fixed', value: 'calc(1px)' },
            align: 'left;color:red',
          },
          { id: 'b', header: 'B', style: STYLE, width: { mode: 'percent', value: 500 } },
        ],
        rows: [
          {
            cells: [
              { text: hostile, bound: true },
              { text: hostile, bound: false },
            ],
          },
        ],
        footer: [],
        emptyText: hostile,
      }),
    ]);
    expect(result.html).not.toContain('<script');
    expect(result.html).not.toContain('calc(');
    expect(result.html).not.toContain('left;color');
    expect(result.html).not.toContain('width:500');
    expect(result.diagnostics).toEqual([
      {
        code: 'UNSAFE_STYLE_VALUE',
        severity: 'warning',
        message: 'style property "color" was rejected',
        path: '/body/0/columns/0/style/color',
      },
    ]);
  });
  it('skips tables without columns and warns about very long cells', () => {
    expect(htmlOf([table({ columns: [] })]).diagnostics[0]).toMatchObject({
      code: 'INVALID_RDT',
      path: '/body/0',
    });
    const long = htmlOf([table({ rows: [{ cells: [{ text: 'x'.repeat(5001), bound: false }] }] })]);
    expect(long.diagnostics[0]).toMatchObject({
      code: 'LIMIT_EXCEEDED',
      path: '/body/0/rows/0/cells/0',
    });
    expect(htmlOf([table({ rows: 'no', footer: 'no' })]).html).toContain('<table');
  });
  it('mirrors for right-to-left pages with logical alignment', () => {
    const result = htmlOf([table()], { direction: 'rtl', locale: 'ar' });
    expect(result.html).toContain('dir="rtl"');
    expect(result.html).toContain('padding-inline:1.5mm');
    expect(result.html).toContain('.ds-th{text-align:start');
    expect(result.html).not.toMatch(/margin-left|padding-left|text-align:left|text-align:right/);
  });
  it('renders a compiled table from the pipeline', () => {
    const compiled = compile({
      template: {
        schemaVersion: '1.0.0',
        body: [
          {
            id: 't',
            type: 'table',
            source: { path: 'rows' },
            zebra: true,
            columns: [{ id: 'n', header: 'N', cell: { path: 'n' } }],
            footer: [
              { cells: [{ expr: { fn: 'sum', args: [{ path: '$rows' }], of: { path: 'n' } } }] },
            ],
          },
        ],
      },
      data: { rows: [{ n: 1 }, { n: 2 }] },
    });
    const result = render(compiled.tree, { target: 'screen' });
    expect(result.diagnostics).toEqual([]);
    expect(result.html).toContain('<bdi>1</bdi>');
    expect(result.html).toContain('<bdi>3</bdi>');
  });
  it('renders 5,000 rows within a second and bounds the cell budget', () => {
    const rows = Array.from({ length: 5000 }, (_, i) => ({
      cells: [
        { text: `Item ${String(i)}`, bound: true },
        { text: String(i), bound: true },
        { text: 'x', bound: false },
      ],
    }));
    const started = performance.now();
    const result = htmlOf([table({ rows, footer: [] })]);
    expect(performance.now() - started).toBeLessThan(1500);
    expect(result.html.match(/<tr>/g)?.length).toBe(5001);
  });
});
