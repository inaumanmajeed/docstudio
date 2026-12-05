import { describe, expect, it } from 'vitest';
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

const R = { width: 0.2, color: '#cccccc' };
const C = { width: 0.1, color: '#aaaaaa' };
const O = { width: 0.5, color: '#000000' };
const H = { width: 0.4, color: '#666666' };
const F = { width: 0.3, color: '#333333' };

const cell = (text: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  text,
  bound: false,
  ...extra,
});

function patched(list: unknown, index: number, patch: Record<string, unknown>): unknown[] {
  return (Array.isArray(list) ? list : []).map((item: unknown, at) =>
    at === index && typeof item === 'object' ? { ...item, ...patch } : item,
  );
}

function table(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    kind: 'table',
    id: 't',
    style: STYLE,
    columns: [
      { id: 'a', header: 'A', style: {} },
      { id: 'b', header: 'B', style: {} },
      { id: 'c', header: 'C', style: {} },
    ],
    rows: [0, 1, 2].map((i) => ({
      cells: [cell(`a${String(i)}`), cell(`b${String(i)}`), cell(`c${String(i)}`)],
    })),
    footer: [{ cells: [cell('Total', { span: 2 }), cell('9', { span: 1 })] }],
    repeatHeader: true,
    zebra: false,
    rowBreak: 'avoid',
    ...extra,
  };
}

function renderTable(node: Record<string, unknown>): ReturnType<typeof render> {
  const parsed: unknown = JSON.parse(JSON.stringify({ rdtVersion: '1', page: PAGE, body: [node] }));
  return render(parsed, { target: 'screen' });
}

function declarationsByClass(html: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const match of html.matchAll(/\.(ds-c[0-9a-z]+)\{([^}]*)\}/g)) {
    map.set(match[1] ?? '', match[2] ?? '');
  }
  return map;
}

function sectionRows(html: string, section: 'thead' | 'body' | 'footer'): string[][] {
  const marker =
    section === 'thead'
      ? '<thead>'
      : section === 'body'
        ? '<tbody class="ds-body">'
        : '<tbody class="ds-footer">';
  const start = html.indexOf(marker);
  if (start < 0) return [];
  const end = html.indexOf(section === 'thead' ? '</thead>' : '</tbody>', start);
  const classes = declarationsByClass(html);
  return html
    .slice(start, end)
    .split('<tr')
    .slice(1)
    .map((row) =>
      [...row.matchAll(/<t[dh] class="([^"]*)"/g)].map((cellMatch) => {
        const names = (cellMatch[1] ?? '').split(' ');
        return names
          .map((name) => classes.get(name) ?? '')
          .filter((own) => own !== '')
          .join(';');
      }),
    );
}

const RULES = { rows: R, columns: C, outer: O, header: H, footer: F };
const line = (edge: string, rule: { width: number; color: string }, important = false): string =>
  `border-${edge}:${String(rule.width)}mm solid ${rule.color}${important ? ' !important' : ''}`;

describe('table rules in the renderer', () => {
  it('draws no built-in lines and only the requested ones in a ruled table', () => {
    const html = renderTable(table({ rules: RULES })).html;
    for (const row of [
      ...sectionRows(html, 'thead'),
      ...sectionRows(html, 'body'),
      ...sectionRows(html, 'footer'),
    ]) {
      for (const own of row) expect(own.startsWith('border:0')).toBe(true);
    }
  });

  it('places the header cell edges: frame on top, header line below, column lines between', () => {
    const [header] = sectionRows(renderTable(table({ rules: RULES })).html, 'thead');
    expect(header?.[0]).toBe(
      [
        'border:0',
        line('block-start', O),
        line('block-end', H),
        line('inline-start', O),
        line('inline-end', C),
      ].join(';'),
    );
    expect(header?.[1]).toBe(
      ['border:0', line('block-start', O), line('block-end', H), line('inline-end', C)].join(';'),
    );
    expect(header?.[2]).toBe(
      ['border:0', line('block-start', O), line('block-end', H), line('inline-end', O)].join(';'),
    );
  });

  it('places body edges: row lines between rows, the footer line above the footer', () => {
    const body = sectionRows(renderTable(table({ rules: RULES })).html, 'body');
    expect(body[0]?.[0]).toBe(
      ['border:0', line('block-end', R), line('inline-start', O), line('inline-end', C)].join(';'),
    );
    expect(body[1]?.[1]).toBe(['border:0', line('block-end', R), line('inline-end', C)].join(';'));
    expect(body[2]?.[2]).toBe(['border:0', line('block-end', F), line('inline-end', O)].join(';'));
  });

  it('closes the frame under the footer and spans the last cell to the end', () => {
    const [footer] = sectionRows(renderTable(table({ rules: RULES })).html, 'footer');
    expect(footer?.[0]).toBe(
      ['border:0', line('block-end', O, true), line('inline-start', O), line('inline-end', C)].join(
        ';',
      ),
    );
    expect(footer?.[1]).toBe(
      ['border:0', line('block-end', O, true), line('inline-end', O)].join(';'),
    );
  });

  it('closes the frame under the last body row when there is no footer', () => {
    const body = sectionRows(renderTable(table({ rules: RULES, footer: [] })).html, 'body');
    expect(body[2]?.[0]).toContain(line('block-end', O));
    expect(body[1]?.[0]).toContain(line('block-end', R));
  });

  it('uses the row rule for the header line and the footer line when they are not given', () => {
    const html = renderTable(table({ rules: { rows: R } })).html;
    expect(sectionRows(html, 'thead')[0]?.[0]).toBe('border:0;' + line('block-end', R));
    expect(sectionRows(html, 'body')[2]?.[0]).toBe('border:0;' + line('block-end', R));
  });

  it('draws no frame and no column lines unless asked for', () => {
    const html = renderTable(table({ rules: { rows: R } })).html;
    const all = [...sectionRows(html, 'thead'), ...sectionRows(html, 'body')].flat().join(';');
    expect(all).not.toContain('inline-start');
    expect(all).not.toContain('inline-end');
    expect(all).not.toContain('block-start');
  });

  it('treats an empty rules object as a table with no lines at all', () => {
    const html = renderTable(table({ rules: {} })).html;
    const all = [...sectionRows(html, 'thead'), ...sectionRows(html, 'body')].flat();
    expect(all.every((own) => own === 'border:0')).toBe(true);
  });

  it('applies the rules to the empty state row', () => {
    const html = renderTable(table({ rules: RULES, rows: [], footer: [], emptyText: 'None' })).html;
    expect(html).toContain('ds-empty');
    const own = sectionRows(html, 'body')[0]?.[0] ?? '';
    expect(own).toContain(line('inline-start', O));
    expect(own).toContain(line('inline-end', O));
    expect(own).toContain(line('block-end', O));
  });

  it('keeps the old built-in lines for a table without rules', () => {
    const html = renderTable(table()).html;
    const all = [...sectionRows(html, 'thead'), ...sectionRows(html, 'body')].flat().join(';');
    expect(all).not.toContain('border');
  });

  it('rejects a bad rule, reports it and still draws the others', () => {
    const { html, diagnostics } = renderTable(
      table({
        rules: { rows: { width: -1, color: 'red;background:url(//x.test/a)' }, outer: O },
      }),
    );
    expect(html).not.toContain('url(');
    expect(diagnostics.map((d) => d.code)).toContain('UNSAFE_STYLE_VALUE');
    expect(diagnostics.map((d) => d.path)).toContain('/body/0/rules/rows');
    expect(sectionRows(html, 'thead')[0]?.[0]).toContain(line('block-start', O));
    expect(sectionRows(html, 'body')[0]?.[0] ?? '').not.toContain('0.2mm');
  });

  it.each([
    ['a string', 'rows'],
    ['null', null],
    ['an array', [R]],
  ])('ignores rules that are %s without failing', (_name, rules) => {
    const result = renderTable(table({ rules }));
    expect(result.html).toContain('<table');
    expect(
      sectionRows(result.html, 'body')
        .flat()
        .every((own) => own === ''),
    ).toBe(true);
  });
});

describe('precedence of table rules and styles', () => {
  const COLUMN = { border: { bottom: { width: 2, color: '#ff0000' } } };
  const CELL = { border: { bottom: { width: 3, color: '#00ff00' } } };
  const columnWithStyle = (): unknown[] => patched(table()['columns'], 1, { style: COLUMN });

  it('lets a column style replace the rule on that edge', () => {
    const node = table({ rules: RULES, columns: columnWithStyle() });
    const body = sectionRows(renderTable(node).html, 'body');
    const own = body[0]?.[1] ?? '';
    expect(own.lastIndexOf('border-block-end:2mm solid #ff0000')).toBeGreaterThan(
      own.lastIndexOf(line('block-end', R)),
    );
    expect(body[0]?.[0]).not.toContain('border-block-end:2mm');
  });

  it('lets a cell style win over the column style and the rule', () => {
    const node = table({
      rules: RULES,
      columns: columnWithStyle(),
      rows: patched(table()['rows'], 0, {
        cells: [cell('a0'), cell('b0', { style: CELL }), cell('c0')],
      }),
    });
    const own = sectionRows(renderTable(node).html, 'body')[0]?.[1] ?? '';
    expect(own.lastIndexOf('border-block-end:3mm solid #00ff00')).toBeGreaterThan(
      own.lastIndexOf('border-block-end:2mm solid #ff0000'),
    );
    expect(own.lastIndexOf('border-block-end:2mm solid #ff0000')).toBeGreaterThan(
      own.lastIndexOf(line('block-end', R)),
    );
  });

  it('lets a row style replace the rule on that row edge and keeps the other edges', () => {
    const node = table({ rules: RULES, rows: patched(table()['rows'], 1, { style: COLUMN }) });
    const html = renderTable(node).html;
    const body = sectionRows(html, 'body');
    expect(body[1]?.[0]).toBe(
      ['border:0', line('inline-start', O), line('inline-end', C)].join(';'),
    );
    expect(body[1]?.[0]).not.toContain('block-end');
    expect(body[0]?.[0]).toContain(line('block-end', R));
    expect(html).toContain('border-block-end:2mm solid #ff0000');
  });

  it('keeps a row style with a full border from being overridden by the rule', () => {
    const node = table({
      rules: RULES,
      rows: patched(table()['rows'], 0, { style: { border: { width: 1, color: '#ff0000' } } }),
    });
    expect(sectionRows(renderTable(node).html, 'body')[0]?.[0]).toBe('border:0');
  });
});

describe('the footer closing line and explicit styling', () => {
  const footerWith = (cells: unknown[], rowStyle?: unknown): Record<string, unknown> =>
    table({
      rules: RULES,
      footer: [{ cells, ...(rowStyle === undefined ? {} : { style: rowStyle }) }],
    });
  const own = { border: { bottom: { width: 2, color: '#ff0000' } } };

  it('adds the important closing line only where nothing else styles that edge', () => {
    const [footer] = sectionRows(
      renderTable(footerWith([cell('Total', { span: 2 }), cell('9')])).html,
      'footer',
    );
    expect(footer?.every((css) => css.includes('!important'))).toBe(true);
  });

  it('does not override a footer cell that sets its own bottom border', () => {
    const [footer] = sectionRows(
      renderTable(footerWith([cell('Total', { span: 2, style: own }), cell('9')])).html,
      'footer',
    );
    expect(footer?.[0]).not.toContain('!important');
    expect(footer?.[0]).toContain('border-block-end:2mm solid #ff0000');
    expect(footer?.[1]).toContain('!important');
  });

  it('does not override a footer cell with a full border', () => {
    const [footer] = sectionRows(
      renderTable(
        footerWith([cell('Total', { span: 3, style: { border: { width: 1, color: '#ff0000' } } })]),
      ).html,
      'footer',
    );
    expect(footer?.[0]).not.toContain('!important');
  });

  it('does not override a footer row that sets its own bottom border', () => {
    const [footer] = sectionRows(
      renderTable(footerWith([cell('Total', { span: 3 })], own)).html,
      'footer',
    );
    expect(footer?.[0]).not.toContain('!important');
  });

  it('keeps a right edge frame and the column lines on the footer', () => {
    const [footer] = sectionRows(
      renderTable(footerWith([cell('Total', { span: 2, style: own }), cell('9')])).html,
      'footer',
    );
    expect(footer?.[0]).toContain(line('inline-end', C));
    expect(footer?.[1]).toContain(line('inline-end', O));
  });

  it('leaves the table element and the rows above the footer free of important', () => {
    const html = renderTable(footerWith([cell('Total', { span: 3 })])).html;
    expect(
      [...sectionRows(html, 'thead'), ...sectionRows(html, 'body')].flat().join(';'),
    ).not.toContain('!important');
    expect(html.match(/!important/g)).toHaveLength(1);
  });
});

describe('an empty rules object', () => {
  const emptyRuled = renderTable(table({ rules: {} })).html;

  it('removes the built-in lines in the header, body and footer', () => {
    for (const part of ['thead', 'body', 'footer'] as const) {
      const rows = sectionRows(emptyRuled, part);
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.flat().every((css) => css === 'border:0')).toBe(true);
    }
  });

  it('differs from a table without rules, which keeps the built-in lines', () => {
    const plain = renderTable(table()).html;
    expect(sectionRows(plain, 'body').flat().join('')).not.toContain('border:0');
    expect(emptyRuled).not.toBe(plain);
  });
});
