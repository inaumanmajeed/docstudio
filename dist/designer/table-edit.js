import { insertItem, moveItem, removeItem, replaceItem } from './list-edit.js';
import { isJsonObject } from './model.js';
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
export function columnIds(columns) {
    const ids = new Set();
    for (const column of columns) {
        if (isJsonObject(column) && typeof column['id'] === 'string')
            ids.add(column['id']);
    }
    return ids;
}
export function uniqueColumnId(columns, base = 'column') {
    const taken = columnIds(columns);
    for (let counter = 1;; counter += 1) {
        const candidate = `${base}-${String(counter)}`.slice(0, 128);
        if (!taken.has(candidate))
            return candidate;
    }
}
export function newColumn(columns) {
    return { id: uniqueColumnId(columns), header: `Column ${String(columns.length + 1)}` };
}
export function addColumn(columns, index) {
    return insertItem(columns, newColumn(columns), index);
}
export function duplicateColumn(columns, index) {
    const source = columns[index];
    if (!isJsonObject(source))
        return [...columns];
    const base = typeof source['id'] === 'string' ? source['id'].replace(/-\d+$/, '') : 'column';
    const copy = { ...source, id: uniqueColumnId(columns, base) };
    if (typeof source['header'] === 'string')
        copy['header'] = `${source['header']} copy`;
    return insertItem(columns, copy, index + 1);
}
export function removeColumn(columns, index) {
    if (columns.length <= 1)
        return [...columns];
    return removeItem(columns, index);
}
export function moveColumn(columns, from, to) {
    return moveItem(columns, from, to);
}
export function setColumnProperty(columns, index, key, value) {
    const column = columns[index];
    if (!isJsonObject(column) || key === 'id' || UNSAFE_KEYS.has(key))
        return [...columns];
    const next = {};
    for (const [name, existing] of Object.entries(column)) {
        if (name !== key)
            next[name] = existing;
    }
    if (value !== undefined)
        next[key] = value;
    return replaceItem(columns, index, next);
}
export function widthValue(mode, previous) {
    if (mode === 'auto')
        return { mode: 'auto' };
    const existing = isJsonObject(previous) && typeof previous['value'] === 'number' ? previous['value'] : undefined;
    return { mode, value: existing ?? (mode === 'percent' ? 20 : 30) };
}
export function addFooterRow(footer, text = 'Total') {
    return insertItem(footer, { cells: [{ text }] });
}
export function removeFooterRow(footer, index) {
    return removeItem(footer, index);
}
function cellsOf(row) {
    return isJsonObject(row) && Array.isArray(row['cells']) ? [...row['cells']] : [];
}
export function cellSpan(cell) {
    return isJsonObject(cell) && typeof cell['span'] === 'number' && cell['span'] >= 1
        ? cell['span']
        : 1;
}
export function rowSpan(row) {
    return cellsOf(row).reduce((total, cell) => total + cellSpan(cell), 0);
}
export function fitFooter(footer, columnCount) {
    return footer.map((row) => {
        if (!isJsonObject(row))
            return row;
        const kept = [];
        let used = 0;
        for (const cell of cellsOf(row)) {
            const span = cellSpan(cell);
            if (used + span > columnCount)
                break;
            kept.push(cell);
            used += span;
        }
        if (kept.length === 0)
            return { ...row, cells: [{ text: '' }] };
        return { ...row, cells: kept };
    });
}
export function addFooterCell(footer, row, columnCount) {
    const target = footer[row];
    if (!isJsonObject(target) || rowSpan(target) >= columnCount)
        return [...footer];
    return replaceItem(footer, row, { ...target, cells: insertItem(cellsOf(target), { text: '' }) });
}
export function removeFooterCell(footer, row, cell) {
    const target = footer[row];
    const cells = cellsOf(target);
    if (!isJsonObject(target) || cells.length <= 1)
        return [...footer];
    return replaceItem(footer, row, { ...target, cells: removeItem(cells, cell) });
}
export function setFooterCell(footer, row, cell, patch) {
    const target = footer[row];
    const existing = cellsOf(target)[cell];
    if (!isJsonObject(target) || !isJsonObject(existing))
        return [...footer];
    const next = { ...existing };
    for (const [key, value] of Object.entries(patch)) {
        if (UNSAFE_KEYS.has(key))
            continue;
        if (value === undefined)
            Reflect.deleteProperty(next, key);
        else
            next[key] = value;
    }
    return replaceItem(footer, row, { ...target, cells: replaceItem(cellsOf(target), cell, next) });
}
export function aggregateExpression(fn, column) {
    const cell = isJsonObject(column) ? column['cell'] : undefined;
    const path = isJsonObject(cell) && typeof cell['path'] === 'string' ? cell['path'] : undefined;
    if (fn === 'count' || path === undefined)
        return { fn, args: [{ path: '$rows' }] };
    return { fn, args: [{ path: '$rows' }], of: { path } };
}
export function emptyStateValue(mode, text) {
    return mode === 'message' ? { mode, text: text ?? 'No rows' } : { mode };
}
export const MAX_BODY_ROWS = 200;
export const MAX_COLUMNS = 50;
function blankCells(count) {
    return Array.from({ length: count }, () => ({ text: '' }));
}
export function blankRow(columnCount) {
    return { cells: blankCells(Math.max(1, columnCount)) };
}
export function fitRow(row, columnCount) {
    if (!isJsonObject(row))
        return row;
    const kept = [];
    let used = 0;
    for (const cell of cellsOf(row)) {
        const span = cellSpan(cell);
        if (used + span > columnCount)
            break;
        kept.push(cell);
        used += span;
    }
    return { ...row, cells: [...kept, ...blankCells(columnCount - used)] };
}
export function fitBodyRows(rows, columnCount) {
    return rows.map((row) => fitRow(row, columnCount));
}
export function resizeColumns(columns, count) {
    const target = Math.min(Math.max(1, count), MAX_COLUMNS);
    if (target <= columns.length)
        return columns.slice(0, target);
    let next = [...columns];
    while (next.length < target)
        next = addColumn(next);
    return next;
}
export function resizeBodyRows(rows, rowCount, columnCount) {
    const target = Math.min(Math.max(0, rowCount), MAX_BODY_ROWS);
    const fitted = fitBodyRows(rows, columnCount).slice(0, target);
    while (fitted.length < target)
        fitted.push(blankRow(columnCount));
    return fitted;
}
export function addBodyRow(rows, columnCount, index) {
    if (rows.length >= MAX_BODY_ROWS)
        return [...rows];
    return insertItem(rows, blankRow(columnCount), index);
}
export function duplicateBodyRow(rows, index) {
    const source = rows[index];
    if (source === undefined || rows.length >= MAX_BODY_ROWS)
        return [...rows];
    return insertItem(rows, source, index + 1);
}
export function setRowStyle(rows, index, style) {
    const row = rows[index];
    if (!isJsonObject(row))
        return [...rows];
    const next = { cells: row['cells'] ?? [] };
    if (style !== undefined && Object.keys(style).length > 0)
        next['style'] = style;
    return replaceItem(rows, index, next);
}
export function styleOf(value) {
    return isJsonObject(value) && isJsonObject(value['style']) ? value['style'] : {};
}
export function moveItemsRow(rows, from, to) {
    return moveItem(rows, from, to);
}
export function removeBodyRowAt(rows, index) {
    return removeItem(rows, index);
}
export function fitRowAt(rows, index, columnCount) {
    const row = rows[index];
    return row === undefined ? [...rows] : replaceItem(rows, index, fitRow(row, columnCount));
}
