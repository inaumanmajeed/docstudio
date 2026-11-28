import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { createDefaultRegistry, validateTemplate } from '../core/index.js';
import { buildCanvasHtml } from './canvas-html.js';
import { createDataContext, scopeFor } from './data-context.js';
import { loadData, loadTemplate } from './golden.fixture.js';
import { buildIndex, mapRdtId } from './model.js';
import { allColumns, columnAtPosition, visibleColumns } from './table-map.js';

const NAMES = ['flow-report', 'invoice', 'rtl-statement'] as const;

describe('rendered table cells map to columns by position', () => {
  it.each(NAMES)('maps every header cell of %s to its column', (name) => {
    const registry = createDefaultRegistry();
    const document = loadTemplate(name);
    const data = loadData(name);
    const validated = validateTemplate(document, { registry });
    const output = buildCanvasHtml({
      template: validated.template,
      data,
      target: 'screen',
      registry,
    });
    const dom = new JSDOM(output.html);
    const index = buildIndex(document);
    const context = createDataContext({ sampleData: data });
    const tables = [...dom.window.document.querySelectorAll('table[data-ds-id]')];
    expect(tables.length).toBeGreaterThan(0);
    let checked = 0;
    for (const table of tables) {
      const raw = table.getAttribute('data-ds-id');
      const id = raw === null ? undefined : mapRdtId(raw, index);
      const entry = id === undefined ? undefined : index.entries.get(id);
      if (entry === undefined) continue;
      const rows = scopeFor(context, index, entry.id, 'rows');
      const mapped = visibleColumns(entry.node, rows.data);
      const headers = [...table.querySelectorAll('thead th')];
      expect(headers.length).toBe(mapped.length);
      headers.forEach((header, position) => {
        const column = columnAtPosition(mapped, position);
        expect(column?.column['header']).toBe(header.textContent);
        checked += 1;
      });
      const firstRow = table.querySelector('tbody tr');
      if (firstRow !== null && !firstRow.querySelector('.ds-empty')) {
        expect(firstRow.querySelectorAll('td').length).toBe(mapped.length);
      }
    }
    expect(checked).toBeGreaterThan(2);
  });

  it('drops a column hidden by its visibility condition from the mapping', () => {
    const table = {
      id: 't',
      type: 'table',
      source: { path: 'rows' },
      columns: [
        { id: 'a', header: 'A', cell: { path: 'x' } },
        {
          id: 'b',
          header: 'B',
          cell: { path: 'x' },
          visible: { fn: 'gt', args: [{ fn: 'count', args: [{ path: '$rows' }] }, 5] },
        },
        { id: 'c', header: 'C', cell: { path: 'x' } },
      ],
    };
    const document = { schemaVersion: '1.0.0', body: [table] };
    const registry = createDefaultRegistry();
    const data = { rows: [{ x: 1 }, { x: 2 }] };
    const validated = validateTemplate(document, { registry });
    const output = buildCanvasHtml({
      template: validated.template,
      data,
      target: 'screen',
      registry,
    });
    const dom = new JSDOM(output.html);
    const headers = [...dom.window.document.querySelectorAll('thead th')].map((h) => h.textContent);
    expect(headers).toEqual(['A', 'C']);
    const index = buildIndex(document);
    const context = createDataContext({ sampleData: data });
    const entry = index.entries.get('t');
    if (entry === undefined) throw new Error('no table');
    const mapped = visibleColumns(entry.node, scopeFor(context, index, 't', 'rows').data);
    expect(mapped.map((m) => m.id)).toEqual(['a', 'c']);
    expect(allColumns(entry.node).length).toBe(3);
    expect(columnAtPosition(mapped, 1)?.id).toBe('c');
  });
});
