import type { JsonObject, JsonValue } from '../core/index.js';
import { resizeBodyRows, resizeColumns, MAX_BODY_ROWS, MAX_COLUMNS } from './table-edit.js';

export interface TablePreview {
  readonly header: string;
  readonly headerText: string;
  readonly stripe: boolean;
  readonly lines: boolean;
  readonly footer: boolean;
}

export interface TableTemplate {
  readonly id: string;
  readonly preview: TablePreview;
  readonly rows: number;
  readonly columns: number;
  readonly data: boolean;
  readonly build: (columnCount: number) => TableStyling;
}

export interface TableStyling {
  readonly columnStyle?: JsonObject;
  readonly headerStyle?: JsonObject;
  readonly zebra: boolean;
  readonly footer?: readonly JsonValue[];
}

const LINE = { width: 0.3, style: 'solid', color: '#98a2b3' } as const;
const SOFT_LINE = { width: 0.3, style: 'solid', color: '#d0d5dd' } as const;
const PADDING = 1.5;

function totalFooter(columnCount: number): JsonValue[] {
  const label: JsonObject = { text: 'Total', style: { fontWeight: 'bold' } };
  if (columnCount > 1) {
    return [
      {
        style: { background: '#f2f4f7' },
        cells: [
          { ...label, span: columnCount - 1 },
          { text: '', align: 'end', style: { fontWeight: 'bold' } },
        ],
      },
    ];
  }
  return [{ style: { background: '#f2f4f7' }, cells: [label] }];
}

export const TABLE_TEMPLATES: readonly TableTemplate[] = [
  {
    id: 'blank',
    preview: {
      header: '#ffffff',
      headerText: '#667085',
      stripe: false,
      lines: false,
      footer: false,
    },
    rows: 3,
    columns: 3,
    data: false,
    build: () => ({ zebra: false }),
  },
  {
    id: 'grid',
    preview: {
      header: '#f2f4f7',
      headerText: '#1d2939',
      stripe: false,
      lines: true,
      footer: false,
    },
    rows: 3,
    columns: 3,
    data: false,
    build: () => ({
      columnStyle: { border: LINE, padding: PADDING },
      headerStyle: { fontWeight: 'bold', background: '#f2f4f7' },
      zebra: false,
    }),
  },
  {
    id: 'striped',
    preview: {
      header: '#e4e7ec',
      headerText: '#1d2939',
      stripe: true,
      lines: false,
      footer: false,
    },
    rows: 4,
    columns: 3,
    data: false,
    build: () => ({
      columnStyle: { padding: PADDING },
      headerStyle: { fontWeight: 'bold', background: '#e4e7ec' },
      zebra: true,
    }),
  },
  {
    id: 'dark',
    preview: { header: '#1d2939', headerText: '#ffffff', stripe: true, lines: true, footer: false },
    rows: 4,
    columns: 3,
    data: false,
    build: () => ({
      columnStyle: { border: SOFT_LINE, padding: PADDING },
      headerStyle: { fontWeight: 'bold', color: '#ffffff', background: '#1d2939' },
      zebra: true,
    }),
  },
  {
    id: 'accent',
    preview: { header: '#3b5bdb', headerText: '#ffffff', stripe: true, lines: true, footer: false },
    rows: 4,
    columns: 3,
    data: false,
    build: () => ({
      columnStyle: { border: { width: 0.3, style: 'solid', color: '#c7d7fe' }, padding: PADDING },
      headerStyle: { fontWeight: 'bold', color: '#ffffff', background: '#3b5bdb' },
      zebra: true,
    }),
  },
  {
    id: 'minimal',
    preview: {
      header: '#ffffff',
      headerText: '#101828',
      stripe: false,
      lines: false,
      footer: false,
    },
    rows: 3,
    columns: 3,
    data: false,
    build: () => ({
      columnStyle: { padding: PADDING },
      headerStyle: { fontWeight: 'bold' },
      zebra: false,
    }),
  },
  {
    id: 'totals',
    preview: { header: '#f2f4f7', headerText: '#1d2939', stripe: false, lines: true, footer: true },
    rows: 4,
    columns: 3,
    data: false,
    build: (columnCount) => ({
      columnStyle: { border: LINE, padding: PADDING },
      headerStyle: { fontWeight: 'bold', background: '#f2f4f7' },
      zebra: false,
      footer: totalFooter(columnCount),
    }),
  },
  {
    id: 'data',
    preview: {
      header: '#1d2939',
      headerText: '#ffffff',
      stripe: true,
      lines: false,
      footer: false,
    },
    rows: 0,
    columns: 3,
    data: true,
    build: () => ({
      columnStyle: { padding: PADDING },
      headerStyle: { fontWeight: 'bold', color: '#ffffff', background: '#1d2939' },
      zebra: true,
    }),
  },
];

function columnsFor(
  existing: readonly JsonValue[],
  count: number,
  styling: TableStyling,
  data: boolean,
): JsonValue[] {
  return resizeColumns(existing, count).map((column): JsonValue => {
    if (typeof column !== 'object' || column === null || Array.isArray(column)) return column;
    const next: JsonObject = { ...column };
    Reflect.deleteProperty(next, 'style');
    Reflect.deleteProperty(next, 'headerStyle');
    if (styling.columnStyle !== undefined) next['style'] = styling.columnStyle;
    if (data) {
      const id = typeof next['id'] === 'string' ? next['id'] : 'value';
      next['cell'] = { path: id };
    } else {
      Reflect.deleteProperty(next, 'cell');
    }
    return next;
  });
}

export interface TableCurrent {
  readonly columns: readonly JsonValue[];
  readonly rows: readonly JsonValue[];
}

export function applyTemplate(
  template: TableTemplate,
  current: TableCurrent,
  columnCount: number,
  rowCount: number,
): Readonly<Record<string, JsonValue | undefined>> {
  const count = Math.min(Math.max(1, columnCount), MAX_COLUMNS);
  const styling = template.build(count);
  const rows = template.data ? 0 : Math.min(Math.max(0, rowCount), MAX_BODY_ROWS);
  return {
    columns: columnsFor(current.columns, count, styling, template.data),
    headerStyle: styling.headerStyle,
    rows: template.data ? undefined : resizeBodyRows(current.rows, rows, count),
    footer: styling.footer === undefined ? undefined : [...styling.footer],
    zebra: styling.zebra ? true : undefined,
    source: template.data ? { path: 'rows' } : undefined,
  };
}
