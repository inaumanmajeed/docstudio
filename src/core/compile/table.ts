import { createItemCursor } from '../binding/scopes.js';
import type { Diagnostic } from '../diagnostics.js';
import { inheritedStyleOf, resolveBorderLine } from '../config/styles.js';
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
  RdtTableRules,
} from '../rdt/types.js';
import type { TableCell, TableColumn } from '../template/types.js';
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

const RULE_KEYS = ['rows', 'columns', 'outer', 'header', 'footer'] as const;

function ruledBorders(env: Env, node: ExpandedTable, ctx: Ctx): RdtTableRules | undefined {
  if (node.rules === undefined) return undefined;
  const diagnostics: Diagnostic[] = [];
  const styleContext = {
    tokens: ctx.config.tokens,
    locks: ctx.config.locks,
    enforceLocks: true,
    diagnostics,
  };
  const rules: { -readonly [K in keyof RdtTableRules]: RdtTableRules[K] } = {};
  for (const key of RULE_KEYS) {
    const value = node.rules[key];
    const line =
      value === undefined
        ? undefined
        : resolveBorderLine(value, styleContext, `${node.origin}/rules/${key}`);
    if (line !== undefined) rules[key] = line;
  }
  env.forward(diagnostics);
  return rules;
}

export function renderTable(
  env: Env,
  node: ExpandedTable,
  ctx: Ctx,
  style: ResolvedStyle,
  id: string,
): RdtTable | undefined {
  const origin = node.origin;
  const inherited = inheritedStyleOf(style);
  const rows =
    node.source === undefined
      ? []
      : env.binder.bindCollection(env.expression(node.source, `${origin}/source`), ctx.scope).items;
  const staticRows = node.rows ?? [];
  const hasContent = rows.length > 0 || staticRows.length > 0;
  if (!hasContent && node.emptyState?.mode === 'hide') return undefined;
  const tableScope: Scope = {
    root: ctx.scope.root,
    current: ctx.scope.current,
    parent: ctx.scope.parent,
    index: ctx.scope.index,
    rows,
    props: ctx.scope.props,
    alias: ctx.scope.alias,
  };
  const visible = visibleColumns(env, node, tableScope);
  const staticCells = staticRows.reduce((total, row) => total + row.cells.length, 0);
  if (!env.spend(rows.length * Math.max(1, visible.length) + staticCells + 1, origin)) {
    return undefined;
  }

  const columns: RdtColumn[] = visible.map(({ index, column }) => {
    const resolved = ctx.resolver.resolve(
      { style: column.style },
      `${origin}/columns/${String(index)}`,
      NEVER,
      inherited,
    );
    env.forward(resolved.diagnostics);
    const header =
      column.headerStyle === undefined
        ? undefined
        : ctx.resolver.resolve(
            { style: column.headerStyle },
            `${origin}/columns/${String(index)}/headerStyle`,
            NEVER,
            inherited,
          );
    if (header !== undefined) env.forward(header.diagnostics);
    return {
      id: column.id,
      header: column.header,
      ...(column.width === undefined ? {} : { width: column.width }),
      ...(column.align === undefined ? {} : { align: column.align }),
      style: resolved.style,
      ...(header === undefined ? {} : { headerStyle: header.style }),
    };
  });
  const headerStyle =
    node.headerStyle === undefined
      ? undefined
      : ctx.resolver.resolve(
          { style: node.headerStyle },
          `${origin}/headerStyle`,
          NEVER,
          inherited,
        );
  if (headerStyle !== undefined) env.forward(headerStyle.diagnostics);

  const staticCell = (cell: TableCell, pointer: string, scope: Scope): RdtFooterCell => {
    const span = cell.span ?? 1;
    const style =
      cell.style === undefined
        ? undefined
        : ctx.resolver.resolve({ style: cell.style }, `${pointer}/style`, NEVER, inherited);
    if (style !== undefined) env.forward(style.diagnostics);
    const extras = {
      span,
      ...(cell.align === undefined ? {} : { align: cell.align }),
      ...(style === undefined ? {} : { style: style.style }),
    };
    if (cell.expr !== undefined) {
      const text = env.binder.bindText(env.expression(cell.expr, `${pointer}/expr`), scope);
      return { text: text.text, bound: true, ...extras };
    }
    return { text: cell.text ?? '', bound: false, ...extras };
  };
  const staticRow = (
    row: { readonly cells: readonly TableCell[]; readonly style?: TableCell['style'] },
    pointer: string,
  ): { cells: readonly RdtFooterCell[]; style?: ResolvedStyle } => {
    const style =
      row.style === undefined
        ? undefined
        : ctx.resolver.resolve({ style: row.style }, `${pointer}/style`, NEVER, inherited);
    if (style !== undefined) env.forward(style.diagnostics);
    return {
      cells: fitFooterRow(
        row.cells.map((cell, cellIndex) =>
          staticCell(cell, `${pointer}/cells/${String(cellIndex)}`, tableScope),
        ),
        columns.length,
      ),
      ...(style === undefined ? {} : { style: style.style }),
    };
  };

  const cellExpressions = visible.map(({ index, column }) =>
    column.cell === undefined
      ? undefined
      : env.expression(column.cell, `${origin}/columns/${String(index)}/cell`),
  );
  const cellBound = visible.map(({ column }) => typeof column.cell !== 'string');
  const bodyRows: RdtTableRow[] = staticRows.map((row, rowIndex) =>
    staticRow(row, `${origin}/rows/${String(rowIndex)}`),
  );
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

  const footer: RdtFooterRow[] = (node.footer ?? []).map((row, rowIndex) =>
    staticRow(row, `${origin}/footer/${String(rowIndex)}`),
  );

  const rules = ruledBorders(env, node, ctx);

  const emptyText =
    !hasContent && node.emptyState?.mode === 'message' ? (node.emptyState.text ?? '') : undefined;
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
    ...(headerStyle === undefined ? {} : { headerStyle: headerStyle.style }),
    rows: bodyRows,
    footer,
    repeatHeader: node.repeatHeader ?? true,
    zebra: node.zebra ?? false,
    rowBreak: node.rowBreak ?? 'avoid',
    ...(emptyText === undefined ? {} : { emptyText }),
    ...(rules === undefined ? {} : { rules }),
  };
}
