import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LIMITS,
  compile,
  validateTemplate,
  type Rdt,
  type RdtTable,
} from '../src/core/index.js';
import { render } from '../src/render/index.js';

const BOLD_BLUE = { fontWeight: 'bold', color: '#1d4ed8' };

function template(table: Record<string, unknown>): unknown {
  return {
    schemaVersion: '1.0.0',
    body: [{ id: 't', type: 'table', ...table }],
  };
}

function tableOf(tree: Rdt | undefined): RdtTable {
  const node = tree?.body[0];
  if (node === undefined || node.kind !== 'table') throw new Error('no table');
  return node;
}

const COLUMNS = [
  { id: 'a', header: 'A' },
  { id: 'b', header: 'B' },
];

describe('fixed table rows', () => {
  it('accepts a table with fixed rows and no data source', () => {
    const value = template({
      columns: COLUMNS,
      rows: [{ cells: [{ text: 'x' }, { text: 'y' }] }],
    });
    expect(validateTemplate(value).valid).toBe(true);
  });

  it('keeps the data source optional but still rejects a table without columns', () => {
    expect(validateTemplate(template({ columns: [] })).valid).toBe(false);
    expect(validateTemplate(template({ rows: [] })).valid).toBe(false);
  });

  it('rejects unknown cell properties and hostile styles', () => {
    expect(
      validateTemplate(template({ columns: COLUMNS, rows: [{ cells: [{ text: 'x', bogus: 1 }] }] }))
        .valid,
    ).toBe(false);
    expect(
      validateTemplate(
        template({
          columns: COLUMNS,
          rows: [{ cells: [{ text: 'x', style: { color: 'url(x)' } }] }],
        }),
      ).valid,
    ).toBe(false);
  });

  it('reports a row that spans more columns than the table has', () => {
    const result = validateTemplate(
      template({ columns: COLUMNS, rows: [{ cells: [{ text: 'x', span: 3 }] }] }),
    );
    expect(result.diagnostics.some((item) => item.code === 'INVALID_TABLE')).toBe(true);
  });

  it('compiles fixed rows before data rows with spans, alignment and styles', () => {
    const result = compile({
      template: template({
        source: { path: 'rows' },
        columns: [
          { id: 'a', header: 'A', cell: { path: 'n' } },
          { id: 'b', header: 'B', cell: { path: 'm' } },
        ],
        rows: [
          {
            style: { background: '#eeeeee' },
            cells: [{ text: 'Wide', span: 2, style: BOLD_BLUE }],
          },
          { cells: [{ text: 'L', align: 'end' }, { expr: { fn: 'add', args: [1, 2] } }] },
        ],
      }),
      data: { rows: [{ n: 'p', m: 'q' }] },
    });
    expect(result.diagnostics.filter((item) => item.severity === 'error')).toEqual([]);
    const table = tableOf(result.tree);
    expect(table.rows).toHaveLength(3);
    expect(table.rows[0]).toMatchObject({
      style: { background: '#eeeeee' },
      cells: [{ text: 'Wide', span: 2, style: { fontWeight: 'bold' } }],
    });
    expect(table.rows[1]?.cells).toMatchObject([
      { text: 'L', align: 'end' },
      { text: '3', bound: true },
    ]);
    expect(table.rows[2]?.cells).toMatchObject([{ text: 'p' }, { text: 'q' }]);
  });

  it('compiles table without a source to its fixed rows only', () => {
    const table = tableOf(
      compile({
        template: template({ columns: COLUMNS, rows: [{ cells: [{ text: '1' }, { text: '2' }] }] }),
        data: {},
      }).tree,
    );
    expect(table.rows).toHaveLength(1);
  });

  it('does not show the empty message or hide the table when fixed rows exist', () => {
    const tree = compile({
      template: template({
        source: { path: 'rows' },
        columns: COLUMNS,
        rows: [{ cells: [{ text: 'x' }] }],
        emptyState: { mode: 'hide' },
      }),
      data: { rows: [] },
    }).tree;
    expect(tree?.body).toHaveLength(1);
  });

  it('resolves header styles per table and per column', () => {
    const table = tableOf(
      compile({
        template: template({
          columns: [{ id: 'a', header: 'A', headerStyle: { color: '#ff0000' } }, COLUMNS[1]],
          headerStyle: { fontWeight: 'bold' },
        }),
        data: {},
      }).tree,
    );
    expect(table.headerStyle).toMatchObject({ fontWeight: 'bold' });
    expect(table.columns[0]?.headerStyle).toMatchObject({ color: '#ff0000' });
    expect(table.columns[1]?.headerStyle).toBeUndefined();
  });

  it('counts fixed cells against the work limit', () => {
    const rows = Array.from({ length: 30 }, () => ({ cells: [{ text: 'x' }, { text: 'y' }] }));
    const result = compile({
      template: template({ columns: COLUMNS, rows }),
      data: {},
      limits: { ...DEFAULT_LIMITS, maxJsonNodes: 20 },
    });
    expect(result.diagnostics.some((item) => item.code === 'LIMIT_EXCEEDED')).toBe(true);
  });
});

describe('fixed table rows in HTML', () => {
  function html(table: Record<string, unknown>, data: unknown = {}): string {
    const tree = compile({ template: template(table), data }).tree;
    if (tree === undefined) throw new Error('no tree');
    const result = render(tree, { target: 'screen' });
    expect(result.diagnostics).toEqual([]);
    return result.html;
  }

  it('renders spans, fixed cell styles, row styles and header styles', () => {
    const output = html({
      columns: COLUMNS,
      headerStyle: { background: '#111111', color: '#ffffff' },
      rows: [
        { style: { background: '#eeeeee' }, cells: [{ text: 'Wide', span: 2, style: BOLD_BLUE }] },
        { cells: [{ text: '' }, { text: 'R', align: 'end' }] },
      ],
    });
    expect(output).toContain('colspan="2"');
    expect(output).toContain('font-weight:bold');
    expect(output).toContain('#eeeeee');
    expect(output).toContain('#111111');
    expect(output).toContain('&nbsp;');
    expect(output).toContain('text-align:end');
  });

  it('escapes fixed cell text and rejects hostile style values at render time', () => {
    const output = html({ columns: COLUMNS, rows: [{ cells: [{ text: '<img onerror=x>' }] }] });
    expect(output).not.toContain('<img');
    expect(output).toContain('&lt;img');
  });

  it('pads short fixed rows to the column count and never exceeds it', () => {
    const output = html({
      columns: [...COLUMNS, { id: 'c', header: 'C' }],
      rows: [{ cells: [{ text: 'only' }] }],
    });
    const body = output.slice(output.indexOf('<tbody'), output.indexOf('</tbody>'));
    expect(body.match(/<td /g)).toHaveLength(3);
  });

  it('renders right to left fixed rows with logical alignment', () => {
    const tree = compile({
      template: {
        schemaVersion: '1.0.0',
        config: { page: { direction: 'rtl' } },
        body: [
          {
            id: 't',
            type: 'table',
            columns: COLUMNS,
            rows: [{ cells: [{ text: 'مرحبا', align: 'start' }, { text: 'x' }] }],
          },
        ],
      },
      data: {},
    }).tree;
    if (tree === undefined) throw new Error('no tree');
    const output = render(tree, { target: 'screen' }).html;
    expect(output).toContain('dir="rtl"');
    expect(output).toContain('مرحبا');
    expect(output).toContain('text-align:start');
  });
});

describe('hostile fixed table content', () => {
  const page = {
    width: 210,
    height: 297,
    margins: [10, 10, 10, 10],
    direction: 'ltr',
    mode: 'flow',
    locale: 'en',
  };
  const hostile = {
    kind: 'table',
    id: 't',
    style: {},
    columns: [
      {
        id: 'a',
        header: '<b>H</b>',
        style: {},
        headerStyle: { color: 'red;background:url(//evil)' },
      },
    ],
    headerStyle: { background: 'url(https://evil.example/x.png)' },
    rows: [
      {
        style: { color: 'expression(alert(1))' },
        cells: [
          {
            text: '<script>alert(1)</script>',
            bound: false,
            span: 1,
            style: { background: 'url(x)', color: '#112233' },
          },
        ],
      },
    ],
    footer: [],
    repeatHeader: true,
    zebra: false,
    rowBreak: 'avoid',
  };

  it('never emits url(), expression() or markup from table cells, rows and headers', () => {
    const parsed: unknown = JSON.parse(JSON.stringify({ rdtVersion: '1', page, body: [hostile] }));
    const result = render(parsed, { target: 'screen' });
    expect(result.html).not.toMatch(/url\(|expression\(|<script|evil/i);
    expect(result.html).toContain('&lt;script&gt;');
    expect(result.html).toContain('&lt;b&gt;H&lt;/b&gt;');
    expect(result.html).toContain('#112233');
    expect(result.diagnostics.some((item) => item.code === 'UNSAFE_STYLE_VALUE')).toBe(true);
  });
});
