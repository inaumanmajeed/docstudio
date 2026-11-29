import type { Expr, JsonObject, JsonValue } from '../core/index.js';
import { insertItem, moveItem, removeItem, replaceItem } from './list-edit.js';
import { isJsonObject } from './model.js';

const UNSAFE_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

export type WidthMode = 'auto' | 'fixed' | 'percent';
export type AggregateName = 'sum' | 'avg' | 'count' | 'min' | 'max';

export function columnIds(columns: readonly JsonValue[]): Set<string> {
  const ids = new Set<string>();
  for (const column of columns) {
    if (isJsonObject(column) && typeof column['id'] === 'string') ids.add(column['id']);
  }
  return ids;
}

export function uniqueColumnId(columns: readonly JsonValue[], base = 'column'): string {
  const taken = columnIds(columns);
  for (let counter = 1; ; counter += 1) {
    const candidate = `${base}-${String(counter)}`.slice(0, 128);
    if (!taken.has(candidate)) return candidate;
  }
}

export function newColumn(columns: readonly JsonValue[]): JsonObject {
  return { id: uniqueColumnId(columns), header: `Column ${String(columns.length + 1)}` };
}

export function addColumn(columns: readonly JsonValue[], index?: number): JsonValue[] {
  return insertItem(columns, newColumn(columns), index);
}

export function duplicateColumn(columns: readonly JsonValue[], index: number): JsonValue[] {
  const source = columns[index];
  if (!isJsonObject(source)) return [...columns];
  const base = typeof source['id'] === 'string' ? source['id'].replace(/-\d+$/, '') : 'column';
  const copy: JsonObject = { ...source, id: uniqueColumnId(columns, base) };
  if (typeof source['header'] === 'string') copy['header'] = `${source['header']} copy`;
  return insertItem(columns, copy, index + 1);
}

export function removeColumn(columns: readonly JsonValue[], index: number): JsonValue[] {
  if (columns.length <= 1) return [...columns];
  return removeItem(columns, index);
}

export function moveColumn(columns: readonly JsonValue[], from: number, to: number): JsonValue[] {
  return moveItem(columns, from, to);
}

export function setColumnProperty(
  columns: readonly JsonValue[],
  index: number,
  key: string,
  value: JsonValue | undefined,
): JsonValue[] {
  const column = columns[index];
  if (!isJsonObject(column) || key === 'id' || UNSAFE_KEYS.has(key)) return [...columns];
  const next: JsonObject = {};
  for (const [name, existing] of Object.entries(column)) {
    if (name !== key) next[name] = existing;
  }
  if (value !== undefined) next[key] = value;
  return replaceItem(columns, index, next);
}

export function widthValue(mode: WidthMode, previous: JsonValue | undefined): JsonObject {
  if (mode === 'auto') return { mode: 'auto' };
  const existing =
    isJsonObject(previous) && typeof previous['value'] === 'number' ? previous['value'] : undefined;
  return { mode, value: existing ?? (mode === 'percent' ? 20 : 30) };
}

export function addFooterRow(footer: readonly JsonValue[], text = 'Total'): JsonValue[] {
  return insertItem(footer, { cells: [{ text }] });
}

export function removeFooterRow(footer: readonly JsonValue[], index: number): JsonValue[] {
  return removeItem(footer, index);
}

function cellsOf(row: JsonValue | undefined): JsonValue[] {
  return isJsonObject(row) && Array.isArray(row['cells']) ? [...row['cells']] : [];
}

export function cellSpan(cell: JsonValue | undefined): number {
  return isJsonObject(cell) && typeof cell['span'] === 'number' && cell['span'] >= 1
    ? cell['span']
    : 1;
}

export function rowSpan(row: JsonValue | undefined): number {
  return cellsOf(row).reduce<number>((total, cell) => total + cellSpan(cell), 0);
}

export function fitFooter(footer: readonly JsonValue[], columnCount: number): JsonValue[] {
  return footer.map((row) => {
    if (!isJsonObject(row)) return row;
    const kept: JsonValue[] = [];
    let used = 0;
    for (const cell of cellsOf(row)) {
      const span = cellSpan(cell);
      if (used + span > columnCount) break;
      kept.push(cell);
      used += span;
    }
    if (kept.length === 0) return { ...row, cells: [{ text: '' }] };
    return { ...row, cells: kept };
  });
}

export function addFooterCell(
  footer: readonly JsonValue[],
  row: number,
  columnCount: number,
): JsonValue[] {
  const target = footer[row];
  if (!isJsonObject(target) || rowSpan(target) >= columnCount) return [...footer];
  return replaceItem(footer, row, { ...target, cells: insertItem(cellsOf(target), { text: '' }) });
}

export function removeFooterCell(
  footer: readonly JsonValue[],
  row: number,
  cell: number,
): JsonValue[] {
  const target = footer[row];
  const cells = cellsOf(target);
  if (!isJsonObject(target) || cells.length <= 1) return [...footer];
  return replaceItem(footer, row, { ...target, cells: removeItem(cells, cell) });
}

export function setFooterCell(
  footer: readonly JsonValue[],
  row: number,
  cell: number,
  patch: Readonly<Record<string, JsonValue | undefined>>,
): JsonValue[] {
  const target = footer[row];
  const existing = cellsOf(target)[cell];
  if (!isJsonObject(target) || !isJsonObject(existing)) return [...footer];
  const next: JsonObject = { ...existing };
  for (const [key, value] of Object.entries(patch)) {
    if (UNSAFE_KEYS.has(key)) continue;
    if (value === undefined) Reflect.deleteProperty(next, key);
    else next[key] = value;
  }
  return replaceItem(footer, row, { ...target, cells: replaceItem(cellsOf(target), cell, next) });
}

export function aggregateExpression(fn: AggregateName, column: JsonValue | undefined): Expr {
  const cell = isJsonObject(column) ? column['cell'] : undefined;
  const path = isJsonObject(cell) && typeof cell['path'] === 'string' ? cell['path'] : undefined;
  if (fn === 'count' || path === undefined) return { fn, args: [{ path: '$rows' }] };
  return { fn, args: [{ path: '$rows' }], of: { path } };
}

export function emptyStateValue(
  mode: 'hide' | 'message' | 'showHeader',
  text: string | undefined,
): JsonObject {
  return mode === 'message' ? { mode, text: text ?? 'No rows' } : { mode };
}

export const MAX_BODY_ROWS = 200;
export const MAX_COLUMNS = 50;

function blankCells(count: number): JsonValue[] {
  return Array.from({ length: count }, (): JsonValue => ({ text: '' }));
}

export function blankRow(columnCount: number): JsonObject {
  return { cells: blankCells(Math.max(1, columnCount)) };
}

export function fitRow(row: JsonValue, columnCount: number): JsonValue {
  if (!isJsonObject(row)) return row;
  const kept: JsonValue[] = [];
  let used = 0;
  for (const cell of cellsOf(row)) {
    const span = cellSpan(cell);
    if (used + span > columnCount) break;
    kept.push(cell);
    used += span;
  }
  return { ...row, cells: [...kept, ...blankCells(columnCount - used)] };
}

export function fitBodyRows(rows: readonly JsonValue[], columnCount: number): JsonValue[] {
  return rows.map((row) => fitRow(row, columnCount));
}

export function resizeColumns(columns: readonly JsonValue[], count: number): JsonValue[] {
  const target = Math.min(Math.max(1, count), MAX_COLUMNS);
  if (target <= columns.length) return columns.slice(0, target);
  let next: JsonValue[] = [...columns];
  while (next.length < target) next = addColumn(next);
  return next;
}

export function resizeBodyRows(
  rows: readonly JsonValue[],
  rowCount: number,
  columnCount: number,
): JsonValue[] {
  const target = Math.min(Math.max(0, rowCount), MAX_BODY_ROWS);
  const fitted = fitBodyRows(rows, columnCount).slice(0, target);
  while (fitted.length < target) fitted.push(blankRow(columnCount));
  return fitted;
}

export function addBodyRow(
  rows: readonly JsonValue[],
  columnCount: number,
  index?: number,
): JsonValue[] {
  if (rows.length >= MAX_BODY_ROWS) return [...rows];
  return insertItem(rows, blankRow(columnCount), index);
}

export function duplicateBodyRow(rows: readonly JsonValue[], index: number): JsonValue[] {
  const source = rows[index];
  if (source === undefined || rows.length >= MAX_BODY_ROWS) return [...rows];
  return insertItem(rows, source, index + 1);
}

export function setRowStyle(
  rows: readonly JsonValue[],
  index: number,
  style: JsonObject | undefined,
): JsonValue[] {
  const row = rows[index];
  if (!isJsonObject(row)) return [...rows];
  const next: JsonObject = { cells: row['cells'] ?? [] };
  if (style !== undefined && Object.keys(style).length > 0) next['style'] = style;
  return replaceItem(rows, index, next);
}

export function styleOf(value: JsonValue | undefined): JsonObject {
  return isJsonObject(value) && isJsonObject(value['style']) ? value['style'] : {};
}

export function moveItemsRow(rows: readonly JsonValue[], from: number, to: number): JsonValue[] {
  return moveItem(rows, from, to);
}

export function removeBodyRowAt(rows: readonly JsonValue[], index: number): JsonValue[] {
  return removeItem(rows, index);
}

export function fitRowAt(
  rows: readonly JsonValue[],
  index: number,
  columnCount: number,
): JsonValue[] {
  const row = rows[index];
  return row === undefined ? [...rows] : replaceItem(rows, index, fitRow(row, columnCount));
}
