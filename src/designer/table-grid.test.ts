import { describe, expect, it } from 'vitest';
import { compile, validateTemplate, type JsonValue } from '../core/index.js';
import {
  MAX_BODY_ROWS,
  MAX_COLUMNS,
  addBodyRow,
  blankRow,
  duplicateBodyRow,
  fitBodyRows,
  resizeBodyRows,
  resizeColumns,
  setFooterCell,
  setRowStyle,
  styleOf,
} from './table-edit.js';
import { TABLE_TEMPLATES, applyTemplate } from './table-templates.js';

const COLUMNS: JsonValue[] = [
  { id: 'column-1', header: 'Column 1' },
  { id: 'column-2', header: 'Column 2' },
];

describe('table grid helpers', () => {
  it('creates blank rows with one empty cell per column', () => {
    expect(blankRow(3)).toEqual({ cells: [{ text: '' }, { text: '' }, { text: '' }] });
    expect(blankRow(0)).toEqual({ cells: [{ text: '' }] });
  });

  it('resizes columns up and down with unique ids and keeps at least one', () => {
    const grown = resizeColumns(COLUMNS, 4);
    expect(grown).toHaveLength(4);
    const ids = grown.map((column) =>
      typeof column === 'object' && column !== null && !Array.isArray(column) ? column['id'] : '',
    );
    expect(new Set(ids).size).toBe(4);
    expect(resizeColumns(grown, 1)).toHaveLength(1);
    expect(resizeColumns(grown, 0)).toHaveLength(1);
    expect(resizeColumns(COLUMNS, 5000)).toHaveLength(MAX_COLUMNS);
  });

  it('resizes rows, keeps the text of existing cells and pads new columns', () => {
    const rows: JsonValue[] = [{ cells: [{ text: 'a' }, { text: 'b' }] }];
    const wider = resizeBodyRows(rows, 2, 3);
    expect(wider).toEqual([
      { cells: [{ text: 'a' }, { text: 'b' }, { text: '' }] },
      { cells: [{ text: '' }, { text: '' }, { text: '' }] },
    ]);
    expect(resizeBodyRows(wider, 1, 1)).toEqual([{ cells: [{ text: 'a' }] }]);
    expect(resizeBodyRows(wider, 0, 3)).toEqual([]);
    expect(resizeBodyRows([], 9999, 2)).toHaveLength(MAX_BODY_ROWS);
  });

  it('drops spanning cells that no longer fit and fills the remainder', () => {
    const rows: JsonValue[] = [{ cells: [{ text: 'wide', span: 3 }] }];
    expect(fitBodyRows(rows, 2)).toEqual([{ cells: [{ text: '' }, { text: '' }] }]);
    expect(fitBodyRows(rows, 4)).toEqual([{ cells: [{ text: 'wide', span: 3 }, { text: '' }] }]);
  });

  it('adds, inserts and duplicates rows within the limit', () => {
    const rows: JsonValue[] = [{ cells: [{ text: 'a' }] }];
    expect(addBodyRow(rows, 1)).toHaveLength(2);
    expect(addBodyRow(rows, 1, 0)[0]).toEqual({ cells: [{ text: '' }] });
    expect(duplicateBodyRow(rows, 0)).toEqual([rows[0], rows[0]]);
    const full = Array.from({ length: MAX_BODY_ROWS }, () => blankRow(1));
    expect(addBodyRow(full, 1)).toHaveLength(MAX_BODY_ROWS);
    expect(duplicateBodyRow(full, 0)).toHaveLength(MAX_BODY_ROWS);
  });

  it('sets and clears cell and row styles without touching other properties', () => {
    const rows: JsonValue[] = [{ cells: [{ text: 'a' }, { text: 'b' }] }];
    const styled = setFooterCell(rows, 0, 1, { style: { fontWeight: 'bold' } });
    expect(styleOf(styled[0])).toEqual({});
    expect(styled[0]).toEqual({
      cells: [{ text: 'a' }, { text: 'b', style: { fontWeight: 'bold' } }],
    });
    const cleared = setFooterCell(styled, 0, 1, { style: undefined });
    expect(cleared).toEqual(rows);
    const rowStyled = setRowStyle(rows, 0, { background: '#eeeeee' });
    expect(styleOf(rowStyled[0])).toEqual({ background: '#eeeeee' });
    expect(setRowStyle(rowStyled, 0, {})).toEqual(rows);
  });
});

describe('table templates', () => {
  it('lists unique templates including a data bound one', () => {
    const ids = TABLE_TEMPLATES.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(TABLE_TEMPLATES.some((template) => template.data)).toBe(true);
    expect(TABLE_TEMPLATES.length).toBeGreaterThanOrEqual(6);
  });

  for (const template of TABLE_TEMPLATES) {
    it(`produces a valid, compilable table for ${template.id} at several sizes`, () => {
      for (const [rows, columns] of [
        [template.rows, template.columns],
        [1, 1],
        [6, 5],
      ] as const) {
        const patch = applyTemplate(template, { columns: COLUMNS, rows: [] }, columns, rows);
        const node: Record<string, unknown> = { id: 't', type: 'table' };
        for (const [key, value] of Object.entries(patch))
          if (value !== undefined) node[key] = value;
        const document = { schemaVersion: '1.0.0', body: [node] };
        const validation = validateTemplate(document);
        expect(validation.diagnostics.filter((item) => item.severity === 'error')).toEqual([]);
        const result = compile({ template: document, data: { rows: [{ column1: 'x' }] } });
        expect(result.diagnostics.filter((item) => item.severity === 'error')).toEqual([]);
        const table = result.tree?.body[0];
        expect(table?.kind === 'table' && table.columns.length).toBe(columns);
      }
    });
  }

  it('keeps existing row text when a template is applied', () => {
    const rows: JsonValue[] = [{ cells: [{ text: 'keep' }, { text: '' }] }];
    const grid = TABLE_TEMPLATES.find((template) => template.id === 'grid');
    if (grid === undefined) throw new Error('missing grid template');
    const patch = applyTemplate(grid, { columns: COLUMNS, rows }, 2, 2);
    expect(patch['rows']).toEqual([
      { cells: [{ text: 'keep' }, { text: '' }] },
      { cells: [{ text: '' }, { text: '' }] },
    ]);
  });

  it('removes the data source and fixed rows consistently', () => {
    const data = TABLE_TEMPLATES.find((template) => template.data);
    const grid = TABLE_TEMPLATES.find((template) => !template.data);
    if (data === undefined || grid === undefined) throw new Error('missing templates');
    const dataPatch = applyTemplate(data, { columns: COLUMNS, rows: [] }, 2, 5);
    expect(dataPatch['source']).toEqual({ path: 'rows' });
    expect(dataPatch['rows']).toBeUndefined();
    const gridPatch = applyTemplate(grid, { columns: COLUMNS, rows: [] }, 2, 2);
    expect(gridPatch['source']).toBeUndefined();
    expect(gridPatch['rows']).toHaveLength(2);
  });

  it('adds a total row spanning all but the last column for the totals template', () => {
    const totals = TABLE_TEMPLATES.find((template) => template.id === 'totals');
    if (totals === undefined) throw new Error('missing totals template');
    const patch = applyTemplate(totals, { columns: COLUMNS, rows: [] }, 4, 2);
    expect(patch['footer']).toMatchObject([{ cells: [{ text: 'Total', span: 3 }, { text: '' }] }]);
  });
});
