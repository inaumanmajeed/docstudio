import { describe, expect, it } from 'vitest';
import { createDefaultRegistry, validateTemplate, type JsonValue } from '../core/index.js';
import { isJsonObject } from './model.js';
import {
  addColumn,
  addFooterCell,
  addFooterRow,
  aggregateExpression,
  columnIds,
  duplicateColumn,
  emptyStateValue,
  fitFooter,
  rowSpan,
  moveColumn,
  removeColumn,
  removeFooterCell,
  removeFooterRow,
  setColumnProperty,
  setFooterCell,
  uniqueColumnId,
  widthValue,
} from './table-edit.js';

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

const COLUMNS: readonly JsonValue[] = [
  { id: 'name', header: 'Name', cell: { path: 'name' } },
  { id: 'price', header: 'Price', cell: { path: 'price' }, align: 'end' },
];

function idsOf(columns: readonly JsonValue[]): unknown[] {
  return columns.map((column) => (isJsonObject(column) ? column['id'] : undefined));
}

function templateOf(columns: readonly JsonValue[], footer: readonly JsonValue[]): JsonValue {
  return {
    schemaVersion: '1.0.0',
    body: [
      {
        id: 't',
        type: 'table',
        source: { path: 'rows' },
        columns: [...columns],
        ...(footer.length === 0 ? {} : { footer: [...footer] }),
      },
    ],
  };
}

function valid(document: JsonValue): boolean {
  return validateTemplate(document, { registry: createDefaultRegistry() }).valid;
}

describe('column operations', () => {
  it('adds, duplicates, moves and removes columns with unique ids', () => {
    const frozen = deepFreeze(structuredClone(COLUMNS));
    const added = addColumn(frozen);
    expect(added.length).toBe(3);
    expect(columnIds(added).size).toBe(3);
    const copy = duplicateColumn(added, 1);
    expect(copy.length).toBe(4);
    expect(columnIds(copy).size).toBe(4);
    expect(copy[2]).toMatchObject({ header: 'Price copy', cell: { path: 'price' }, align: 'end' });
    expect(idsOf(moveColumn(frozen, 0, 1))).toEqual(['price', 'name']);
    expect(removeColumn(frozen, 0).length).toBe(1);
    expect(removeColumn(frozen.slice(0, 1), 0).length).toBe(1);
    expect(uniqueColumnId(frozen)).toBe('column-1');
    expect(frozen).toEqual(COLUMNS);
  });

  it('sets and removes column properties but never the id', () => {
    const next = setColumnProperty(COLUMNS, 0, 'align', 'center');
    expect(next[0]).toMatchObject({ align: 'center' });
    expect(setColumnProperty(next, 0, 'align', undefined)[0]).not.toHaveProperty('align');
    expect(setColumnProperty(COLUMNS, 0, 'id', 'other')).toEqual(COLUMNS);
    expect(setColumnProperty(COLUMNS, 9, 'align', 'end')).toEqual(COLUMNS);
  });

  it('computes width values for each mode and keeps a previous value', () => {
    expect(widthValue('auto', undefined)).toEqual({ mode: 'auto' });
    expect(widthValue('fixed', undefined)).toEqual({ mode: 'fixed', value: 30 });
    expect(widthValue('percent', undefined)).toEqual({ mode: 'percent', value: 20 });
    expect(widthValue('percent', { mode: 'fixed', value: 45 })).toEqual({
      mode: 'percent',
      value: 45,
    });
  });
});

describe('footer operations', () => {
  it('adds and removes rows and cells and patches a cell', () => {
    const count = { fn: 'count', args: [{ path: '$rows' }] };
    let footer = addFooterRow([]);
    expect(footer).toEqual([{ cells: [{ text: 'Total' }] }]);
    expect(addFooterCell(footer, 0, 1)).toEqual(footer);
    footer = addFooterCell(footer, 0, 2);
    expect(footer).toEqual([{ cells: [{ text: 'Total' }, { text: '' }] }]);
    expect(addFooterCell(footer, 0, 2)).toEqual(footer);
    expect(rowSpan(footer[0])).toBe(2);
    footer = setFooterCell(footer, 0, 1, { expr: count, text: undefined, span: 1 });
    expect(footer).toEqual([{ cells: [{ text: 'Total' }, { expr: count, span: 1 }] }]);
    expect(removeFooterCell(footer, 0, 0)).toEqual([{ cells: [{ expr: count, span: 1 }] }]);
    const single = removeFooterCell(footer, 0, 0);
    expect(removeFooterCell(single, 0, 0)).toEqual(single);
    expect(removeFooterRow(footer, 0)).toEqual([]);
  });

  it('builds aggregate expressions from a column cell path', () => {
    expect(aggregateExpression('sum', COLUMNS[1])).toEqual({
      fn: 'sum',
      args: [{ path: '$rows' }],
      of: { path: 'price' },
    });
    expect(aggregateExpression('count', COLUMNS[1])).toEqual({
      fn: 'count',
      args: [{ path: '$rows' }],
    });
    expect(aggregateExpression('avg', { id: 'x', header: 'X' })).toEqual({
      fn: 'avg',
      args: [{ path: '$rows' }],
    });
  });

  it('describes the empty state', () => {
    expect(emptyStateValue('hide', undefined)).toEqual({ mode: 'hide' });
    expect(emptyStateValue('message', undefined)).toEqual({ mode: 'message', text: 'No rows' });
    expect(emptyStateValue('message', 'None')).toEqual({ mode: 'message', text: 'None' });
    expect(emptyStateValue('showHeader', 'x')).toEqual({ mode: 'showHeader' });
  });
});

describe('footer fitting', () => {
  it('drops trailing cells that no longer fit the column count', () => {
    const footer: JsonValue[] = [{ cells: [{ text: 'a' }, { text: 'b', span: 2 }, { text: 'c' }] }];
    expect(fitFooter(footer, 3)).toEqual([{ cells: [{ text: 'a' }, { text: 'b', span: 2 }] }]);
    expect(fitFooter(footer, 2)).toEqual([{ cells: [{ text: 'a' }] }]);
    expect(fitFooter(footer, 1)).toEqual([{ cells: [{ text: 'a' }] }]);
    expect(fitFooter([{ cells: [{ text: 'x', span: 3 }] }], 2)).toEqual([
      { cells: [{ text: '' }] },
    ]);
    expect(fitFooter(footer, 9)).toEqual(footer);
  });
});

describe('table edits keep the template valid (seeded property test)', () => {
  it('every sequence of column and footer edits validates with unique column ids', () => {
    const next = seeded(11);
    for (let run = 0; run < 40; run += 1) {
      let columns: JsonValue[] = [...COLUMNS];
      let footer: JsonValue[] = [];
      for (let step = 0; step < 25; step += 1) {
        const pick = Math.floor(next() * 10);
        const index = Math.floor(next() * (columns.length + 1));
        switch (pick) {
          case 0:
            columns = addColumn(columns, index);
            break;
          case 1:
            columns = duplicateColumn(columns, index);
            break;
          case 2:
            columns = removeColumn(columns, index);
            footer = fitFooter(footer, columns.length);
            break;
          case 3:
            columns = moveColumn(columns, index, Math.floor(next() * columns.length));
            break;
          case 4:
            columns = setColumnProperty(columns, index, 'header', `H${String(step)}`);
            break;
          case 5:
            columns = setColumnProperty(
              columns,
              index,
              'width',
              widthValue(next() < 0.5 ? 'fixed' : 'percent', undefined),
            );
            break;
          case 6:
            footer = addFooterRow(footer);
            break;
          case 7:
            footer = addFooterCell(footer, Math.floor(next() * footer.length), columns.length);
            break;
          case 8:
            footer = setFooterCell(footer, Math.floor(next() * footer.length), 0, { span: 1 });
            footer = fitFooter(footer, columns.length);
            break;
          default:
            footer = removeFooterRow(footer, Math.floor(next() * footer.length));
            break;
        }
        expect(columnIds(columns).size).toBe(columns.length);
        expect(columns.length).toBeGreaterThanOrEqual(1);
        expect(valid(templateOf(columns, footer))).toBe(true);
      }
    }
  });
});
