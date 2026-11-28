import {
  createBinder,
  parseExpression,
  type FormatterRegistry,
  type JsonObject,
  type Limits,
  type Scope,
} from '../core/index.js';
import { isJsonObject } from './model.js';

export interface MappedColumn {
  readonly id: string;
  readonly position: number;
  readonly column: JsonObject;
}

export interface VisibleOptions {
  readonly formatters?: FormatterRegistry;
  readonly limits?: Limits;
}

export function allColumns(table: JsonObject): readonly JsonObject[] {
  const columns = table['columns'];
  return Array.isArray(columns) ? columns.filter(isJsonObject) : [];
}

export function visibleColumns(
  table: JsonObject,
  rowsScope: Scope | undefined,
  options: VisibleOptions = {},
): readonly MappedColumn[] {
  const binder = createBinder({
    ...(options.formatters === undefined ? {} : { formatters: options.formatters }),
    ...(options.limits === undefined ? {} : { limits: options.limits }),
  });
  const result: MappedColumn[] = [];
  for (const column of allColumns(table)) {
    const id = column['id'];
    if (typeof id !== 'string') continue;
    const visible = column['visible'];
    let shown = true;
    if (visible !== undefined && rowsScope !== undefined) {
      const parsed = parseExpression(visible);
      if (parsed.expression !== undefined) shown = binder.condition(parsed.expression, rowsScope);
    }
    if (shown) result.push({ id, position: result.length, column });
  }
  return result;
}

export function columnAtPosition(
  columns: readonly MappedColumn[],
  position: number,
): MappedColumn | undefined {
  return columns[position];
}
