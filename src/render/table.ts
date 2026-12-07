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
import { borderLine, styleCss, type Side } from './style-css.js';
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

export function styleDeclarations(env: Env, value: unknown, pointer: string): string {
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

const RULE_KEYS = ['rows', 'columns', 'outer', 'header', 'footer'] as const;
type RuleKey = (typeof RULE_KEYS)[number];

interface Spot {
  readonly top?: boolean;
  readonly bottom: RuleKey;
  readonly first: boolean;
  readonly last: boolean;
  readonly important?: boolean;
}

type Lines = Partial<Record<RuleKey, unknown>>;

function ruleLines(env: Env, value: unknown, pointer: string): Lines | undefined {
  if (!isRecord(value)) return undefined;
  const lines: Lines = {};
  for (const key of RULE_KEYS) {
    const rule = value[key];
    if (rule === undefined) continue;
    if (borderLine(rule, {}, 'bottom') === undefined) {
      warn(
        env,
        'UNSAFE_STYLE_VALUE',
        `table rule "${key}" was rejected`,
        `${pointer}/rules/${key}`,
      );
    } else {
      lines[key] = rule;
    }
  }
  return lines;
}

function owns(styles: readonly unknown[], side: Side): boolean {
  return styles.some((style) => {
    const border = isRecord(style) ? style['border'] : undefined;
    return (
      isRecord(border) && ['width', 'color', 'style', side].some((key) => border[key] !== undefined)
    );
  });
}

function ruleCss(lines: Lines | undefined, spot: Spot, styles: readonly unknown[]): string[] {
  if (lines === undefined) return [];
  const draw = (key: RuleKey, side: Side, important = false): string => {
    const css =
      lines[key] === undefined || owns(styles, side) ? undefined : borderLine(lines[key], {}, side);
    return css === undefined ? '' : important ? `${css} !important` : css;
  };
  return [
    'border:0',
    spot.top === true ? draw('outer', 'top') : '',
    draw(spot.bottom, 'bottom', spot.important),
    spot.first ? draw('outer', 'start') : '',
    spot.last ? draw('outer', 'end') : draw('columns', 'end'),
  ];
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
    const base = styleDeclarations(env, column['style'], `${pointer}/columns/${String(index)}`);
    const align = alignCss(column['align']);
    return [base, align]
      .filter((part): part is string => part !== undefined && part !== '')
      .join(';');
  });
  const lines = ruleLines(env, node['rules'], pointer);
  const bodyCount = rows.length > 0 ? rows.length : typeof node['emptyText'] === 'string' ? 1 : 0;
  const boundary = (key: 'header' | 'footer'): RuleKey =>
    lines?.[key] === undefined ? 'rows' : key;
  const afterHeader: RuleKey =
    bodyCount > 0 ? boundary('header') : footer.length > 0 ? boundary('footer') : 'outer';
  const afterBody: RuleKey = footer.length > 0 ? boundary('footer') : 'outer';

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
    const edges = ruleCss(
      lines,
      { top: true, bottom: afterHeader, first: index === 0, last: index === columnCount - 1 },
      [],
    );
    html += `<th ${classAttr(env, 'ds-th', [...edges, colCss[index] ?? '', headerBase, own])} scope="col">${escapeHtml(textOf(column['header']))}</th>`;
  });
  html += '</tr></thead><tbody class="ds-body">';
  if (rows.length === 0 && typeof node['emptyText'] === 'string') {
    const edges = ruleCss(lines, { bottom: afterBody, first: true, last: true }, []);
    html += `<tr><td ${classAttr(env, 'ds-td ds-empty', edges)} colspan="${String(columnCount)}">${escapeHtml(node['emptyText'])}</td></tr>`;
  }
  rows.forEach((row, rowIndex) => {
    const at = `${pointer}/rows/${String(rowIndex)}`;
    const rowStyle = isRecord(row) ? styleDeclarations(env, row['style'], at) : '';
    const rowRaw = isRecord(row) ? row['style'] : undefined;
    const bottom: RuleKey = rowIndex < bodyCount - 1 ? 'rows' : afterBody;
    const cells = isRecord(row) ? listOf(row['cells']) : [];
    html += rowStyle === '' ? '<tr>' : `<tr ${classAttr(env, 'ds-tr', [rowStyle])}>`;
    let used = 0;
    cells.forEach((cell, cellIndex) => {
      if (used >= columnCount) return;
      const record = isRecord(cell) ? cell : {};
      const span = spanOf(record['span'], columnCount - used);
      const align = alignCss(record['align']) ?? '';
      const own = styleDeclarations(env, record['style'], `${at}/cells/${String(cellIndex)}`);
      const edges = ruleCss(
        lines,
        { bottom, first: used === 0, last: used + span >= columnCount },
        [rowRaw],
      );
      const attributes = classAttr(env, 'ds-td', [...edges, colCss[used] ?? '', align, own]);
      const inner = cellHtml(env, cell, `${at}/cells/${String(cellIndex)}`);
      const filled = inner === '' && record['span'] !== undefined ? '&nbsp;' : inner;
      html += `<td ${attributes}${span > 1 ? ` colspan="${String(span)}"` : ''}>${filled}</td>`;
      used += span;
    });
    for (; used < columnCount; used += 1) {
      const edges = ruleCss(lines, { bottom, first: used === 0, last: used === columnCount - 1 }, [
        rowRaw,
      ]);
      html += `<td ${classAttr(env, 'ds-td', [...edges, colCss[used] ?? ''])}></td>`;
    }
    html += '</tr>';
  });
  html += '</tbody>';
  if (footer.length > 0) {
    html += '<tbody class="ds-footer">';
    footer.forEach((row, rowIndex) => {
      const at = `${pointer}/footer/${String(rowIndex)}`;
      const rowStyle = isRecord(row) ? styleDeclarations(env, row['style'], at) : '';
      const rowRaw = isRecord(row) ? row['style'] : undefined;
      const bottom: RuleKey = rowIndex < footer.length - 1 ? 'rows' : 'outer';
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
        const edges = ruleCss(
          lines,
          { bottom, first: used === 0, last: used + span >= columnCount, important: true },
          [rowRaw, cell['style']],
        );
        html += `<td ${classAttr(env, 'ds-td', [...edges, align, own])} colspan="${String(span)}">${cellHtml(env, cell, `${at}/cells/${String(cellIndex)}`)}</td>`;
        used += span;
      });
      html += '</tr>';
    });
    html += '</tbody>';
  }
  return `${html}</table>`;
}
