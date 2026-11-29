import {
  classAttr,
  escapeCell,
  isRecord,
  listOf,
  textOf,
  warn,
  type Env,
  type Record2,
} from './common.js';
import { length, oneOf } from './css-values.js';
import { escapeHtml } from './escape.js';
import { styleCss } from './style-css.js';
import type { ResolvedStyle } from '../core/index.js';

const LONG_CELL = 5000;
const ALIGN = ['start', 'center', 'end'] as const;

function widthCss(value: unknown): string | undefined {
  if (!isRecord(value)) return undefined;
  const mode = oneOf(value['mode'], ['auto', 'fixed', 'percent'] as const);
  if (mode === 'fixed') return length(value['value'], 'mm', 0, 10000);
  if (mode === 'percent') {
    const percent = length(value['value'], 'pt', 0, 100);
    return percent === undefined ? undefined : percent.replace('pt', '%');
  }
  return undefined;
}

function alignCss(value: unknown): string | undefined {
  const align = oneOf(value, ALIGN);
  return align === undefined ? undefined : `text-align:${align}`;
}

function columnStyle(env: Env, column: Record2, pointer: string): string {
  const style = column['style'];
  if (!isRecord(style)) return '';
  const result = styleCss(style satisfies ResolvedStyle);
  for (const property of result.rejected) {
    warn(
      env,
      'UNSAFE_STYLE_VALUE',
      `style property "${property}" was rejected`,
      `${pointer}/style/${property}`,
    );
  }
  return result.declarations;
}

function styleDeclarations(env: Env, value: unknown, pointer: string): string {
  if (!isRecord(value)) return '';
  const result = styleCss(value satisfies ResolvedStyle);
  for (const property of result.rejected) {
    warn(
      env,
      'UNSAFE_STYLE_VALUE',
      `style property "${property}" was rejected`,
      `${pointer}/style/${property}`,
    );
  }
  return result.declarations;
}

function spanOf(value: unknown, remaining: number): number {
  const requested = typeof value === 'number' && Number.isInteger(value) ? value : 1;
  return Math.max(1, Math.min(requested, remaining));
}

function cellHtml(env: Env, cell: unknown, pointer: string): string {
  if (!isRecord(cell)) return '';
  const text = textOf(cell['text']);
  if (text.length > LONG_CELL) {
    warn(
      env,
      'LIMIT_EXCEEDED',
      `the cell holds more than ${String(LONG_CELL)} characters and a row that tall may split across pages`,
      pointer,
    );
  }
  return escapeCell(text, cell['bound'] === true);
}

export function renderTable(
  env: Env,
  node: Record2,
  pointer: string,
  css: readonly string[],
  id: string,
): string {
  const columns = listOf(node['columns']).filter(isRecord);
  const rows = listOf(node['rows']);
  const footer = listOf(node['footer']);
  const columnCount = columns.length;
  if (columnCount === 0) {
    warn(env, 'INVALID_RDT', 'a table without columns was skipped', pointer);
    return '';
  }
  env.nodes += rows.length * columnCount;
  if (env.nodes > env.maxNodes) {
    env.exhausted = true;
    warn(
      env,
      'LIMIT_EXCEEDED',
      `the tree has more than ${String(env.maxNodes)} nodes and cells`,
      pointer,
    );
    return '';
  }
  const classes = ['ds-table'];
  if (node['zebra'] === true) classes.push('ds-zebra');
  if (node['rowBreak'] !== 'auto') classes.push('ds-avoid');
  if (node['repeatHeader'] === false) classes.push('ds-no-repeat');
  const own = css.filter((part) => part !== '').join(';');
  const tableClass =
    own === '' ? classes.join(' ') : `${classes.join(' ')} ${env.sheet.className(own)}`;

  const colCss = columns.map((column, index) => {
    const base = columnStyle(env, column, `${pointer}/columns/${String(index)}`);
    const align = alignCss(column['align']);
    return [base, align]
      .filter((part): part is string => part !== undefined && part !== '')
      .join(';');
  });
  const cellClass = (hook: string, index: number): string =>
    classAttr(env, hook, [colCss[index] ?? '']);

  let html = `<table class="${tableClass}"${id}><colgroup>`;
  columns.forEach((column) => {
    const width = widthCss(column['width']);
    html += width === undefined ? '<col>' : `<col ${classAttr(env, 'ds-col', [`width:${width}`])}>`;
  });
  const headerBase = styleDeclarations(env, node['headerStyle'], `${pointer}/headerStyle`);
  html += '</colgroup><thead><tr>';
  columns.forEach((column, index) => {
    const own = styleDeclarations(
      env,
      column['headerStyle'],
      `${pointer}/columns/${String(index)}/headerStyle`,
    );
    html += `<th ${classAttr(env, 'ds-th', [colCss[index] ?? '', headerBase, own])} scope="col">${escapeHtml(textOf(column['header']))}</th>`;
  });
  html += '</tr></thead><tbody class="ds-body">';
  if (rows.length === 0 && typeof node['emptyText'] === 'string') {
    html += `<tr><td class="ds-td ds-empty" colspan="${String(columnCount)}">${escapeHtml(node['emptyText'])}</td></tr>`;
  }
  rows.forEach((row, rowIndex) => {
    const at = `${pointer}/rows/${String(rowIndex)}`;
    const rowStyle = isRecord(row) ? styleDeclarations(env, row['style'], at) : '';
    const cells = isRecord(row) ? listOf(row['cells']) : [];
    html += rowStyle === '' ? '<tr>' : `<tr ${classAttr(env, 'ds-tr', [rowStyle])}>`;
    let used = 0;
    cells.forEach((cell, cellIndex) => {
      if (used >= columnCount) return;
      const record = isRecord(cell) ? cell : {};
      const span = spanOf(record['span'], columnCount - used);
      const align = alignCss(record['align']) ?? '';
      const own = styleDeclarations(env, record['style'], `${at}/cells/${String(cellIndex)}`);
      const attributes = classAttr(env, 'ds-td', [colCss[used] ?? '', align, own]);
      const inner = cellHtml(env, cell, `${at}/cells/${String(cellIndex)}`);
      const filled = inner === '' && record['span'] !== undefined ? '&nbsp;' : inner;
      html += `<td ${attributes}${span > 1 ? ` colspan="${String(span)}"` : ''}>${filled}</td>`;
      used += span;
    });
    for (; used < columnCount; used += 1) html += `<td ${cellClass('ds-td', used)}></td>`;
    html += '</tr>';
  });
  html += '</tbody>';
  if (footer.length > 0) {
    html += '<tbody class="ds-footer">';
    footer.forEach((row, rowIndex) => {
      const at = `${pointer}/footer/${String(rowIndex)}`;
      const rowStyle = isRecord(row) ? styleDeclarations(env, row['style'], at) : '';
      html += rowStyle === '' ? '<tr>' : `<tr ${classAttr(env, 'ds-tr', [rowStyle])}>`;
      let used = 0;
      const cells = isRecord(row) ? listOf(row['cells']) : [];
      cells.forEach((cell, cellIndex) => {
        if (!isRecord(cell) || used >= columnCount) return;
        const span = spanOf(cell['span'], columnCount - used);
        const align =
          alignCss(cell['align']) ??
          colCss[used]?.split(';').find((part) => part.startsWith('text-align')) ??
          '';
        const own = styleDeclarations(env, cell['style'], `${at}/cells/${String(cellIndex)}`);
        html += `<td ${classAttr(env, 'ds-td', [align, own])} colspan="${String(span)}">${cellHtml(env, cell, `${at}/cells/${String(cellIndex)}`)}</td>`;
        used += span;
      });
      html += '</tr>';
    });
    html += '</tbody>';
  }
  return `${html}</table>`;
}
