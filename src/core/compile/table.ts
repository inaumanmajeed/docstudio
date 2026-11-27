import { createItemCursor } from '../binding/scopes.js';
import type { ResolvedStyle } from '../config/types.js';
import type { Scope } from '../expr/evaluate.js';
import type { ExpandedNode } from '../composite/types.js';
import type {
  RdtCell,
  RdtColumn,
  RdtFooterCell,
  RdtFooterRow,
  RdtTable,
  RdtTableRow,
} from '../rdt/types.js';
import type { TableColumn } from '../template/types.js';
import type { Env } from './env.js';
import type { Ctx } from './context.js';

export type ExpandedTable = Extract<ExpandedNode, { type: 'table' }>;

interface VisibleColumn {
  readonly index: number;
  readonly column: TableColumn;
}

const NEVER = (): boolean => false;

function visibleColumns(
  env: Env,
  node: ExpandedTable,
  tableScope: Scope,
): readonly VisibleColumn[] {
  const result: VisibleColumn[] = [];
  node.columns.forEach((column, index) => {
    const pointer = `${node.origin}/columns/${String(index)}/visible`;
    if (
      column.visible === undefined ||
      env.binder.condition(env.expression(column.visible, pointer), tableScope)
    ) {
      result.push({ index, column });
    }
  });
  return result;
}

function fitFooterRow(
  cells: readonly RdtFooterCell[],
  available: number,
): readonly RdtFooterCell[] {
  const fitted: RdtFooterCell[] = [];
  let used = 0;
  for (const cell of cells) {
    if (used >= available) break;
    const span = Math.min(cell.span, available - used);
    fitted.push(span === cell.span ? cell : { ...cell, span });
    used += span;
  }
  return fitted;
}

export function renderTable(
  env: Env,
  node: ExpandedTable,
  ctx: Ctx,
  style: ResolvedStyle,
  id: string,
): RdtTable | undefined {
  const origin = node.origin;
  const collection = env.binder.bindCollection(
    env.expression(node.source, `${origin}/source`),
    ctx.scope,
  );
  const rows = collection.items;
  if (rows.length === 0 && node.emptyState?.mode === 'hide') return undefined;
  const tableScope: Scope = {
    root: ctx.scope.root,
    current: ctx.scope.current,
    parent: ctx.scope.parent,
    index: ctx.scope.index,
    rows,
    props: ctx.scope.props,
  };
  const visible = visibleColumns(env, node, tableScope);
  if (!env.spend(rows.length * Math.max(1, visible.length) + 1, origin)) return undefined;

  const columns: RdtColumn[] = visible.map(({ index, column }) => {
    const resolved = ctx.resolver.resolve(
      { style: column.style },
      `${origin}/columns/${String(index)}`,
      NEVER,
    );
    env.forward(resolved.diagnostics);
    return {
      id: column.id,
      header: column.header,
      ...(column.width === undefined ? {} : { width: column.width }),
      ...(column.align === undefined ? {} : { align: column.align }),
      style: resolved.style,
    };
  });

  const cellExpressions = visible.map(({ index, column }) =>
    column.cell === undefined
      ? undefined
      : env.expression(column.cell, `${origin}/columns/${String(index)}/cell`),
  );
  const cellBound = visible.map(({ column }) => typeof column.cell !== 'string');
  const bodyRows: RdtTableRow[] = [];
  const cursor = createItemCursor(ctx.scope, rows);
  for (let r = 0; r < rows.length; r += 1) {
    const scope = cursor.at(r);
    const cells: RdtCell[] = [];
    for (let c = 0; c < cellExpressions.length; c += 1) {
      const expression = cellExpressions[c];
      cells.push(
        expression === undefined
          ? { text: '', bound: false }
          : { text: env.binder.bindText(expression, scope).text, bound: cellBound[c] ?? true },
      );
    }
    bodyRows.push({ cells });
  }

  const footer: RdtFooterRow[] = [];
  (node.footer ?? []).forEach((row, rowIndex) => {
    const cells: RdtFooterCell[] = row.cells.map((cell, cellIndex) => {
      const pointer = `${origin}/footer/${String(rowIndex)}/cells/${String(cellIndex)}`;
      const span = cell.span ?? 1;
      const align = cell.align === undefined ? {} : { align: cell.align };
      if (cell.expr !== undefined) {
        const text = env.binder.bindText(env.expression(cell.expr, `${pointer}/expr`), tableScope);
        return { text: text.text, bound: true, span, ...align };
      }
      return { text: cell.text ?? '', bound: false, span, ...align };
    });
    footer.push({ cells: fitFooterRow(cells, columns.length) });
  });

  const emptyText =
    rows.length === 0 && node.emptyState?.mode === 'message'
      ? (node.emptyState.text ?? '')
      : undefined;
  return {
    kind: 'table',
    id,
    style,
    ...(node.name === undefined ? {} : { name: node.name }),
    ...(node.width === undefined ? {} : { width: node.width }),
    ...(node.height === undefined ? {} : { height: node.height }),
    ...(node.frame === undefined ? {} : { frame: node.frame }),
    ...(node.break === undefined ? {} : { break: node.break }),
    columns,
    rows: bodyRows,
    footer,
    repeatHeader: node.repeatHeader ?? true,
    zebra: node.zebra ?? false,
    rowBreak: node.rowBreak ?? 'avoid',
    ...(emptyText === undefined ? {} : { emptyText }),
  };
}
