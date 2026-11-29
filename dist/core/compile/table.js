import { createItemCursor } from '../binding/scopes.js';
const NEVER = () => false;
function visibleColumns(env, node, tableScope) {
    const result = [];
    node.columns.forEach((column, index) => {
        const pointer = `${node.origin}/columns/${String(index)}/visible`;
        if (column.visible === undefined ||
            env.binder.condition(env.expression(column.visible, pointer), tableScope)) {
            result.push({ index, column });
        }
    });
    return result;
}
function fitFooterRow(cells, available) {
    const fitted = [];
    let used = 0;
    for (const cell of cells) {
        if (used >= available)
            break;
        const span = Math.min(cell.span, available - used);
        fitted.push(span === cell.span ? cell : { ...cell, span });
        used += span;
    }
    return fitted;
}
export function renderTable(env, node, ctx, style, id) {
    const origin = node.origin;
    const rows = node.source === undefined
        ? []
        : env.binder.bindCollection(env.expression(node.source, `${origin}/source`), ctx.scope).items;
    const staticRows = node.rows ?? [];
    const hasContent = rows.length > 0 || staticRows.length > 0;
    if (!hasContent && node.emptyState?.mode === 'hide')
        return undefined;
    const tableScope = {
        root: ctx.scope.root,
        current: ctx.scope.current,
        parent: ctx.scope.parent,
        index: ctx.scope.index,
        rows,
        props: ctx.scope.props,
    };
    const visible = visibleColumns(env, node, tableScope);
    const staticCells = staticRows.reduce((total, row) => total + row.cells.length, 0);
    if (!env.spend(rows.length * Math.max(1, visible.length) + staticCells + 1, origin)) {
        return undefined;
    }
    const columns = visible.map(({ index, column }) => {
        const resolved = ctx.resolver.resolve({ style: column.style }, `${origin}/columns/${String(index)}`, NEVER);
        env.forward(resolved.diagnostics);
        const header = column.headerStyle === undefined
            ? undefined
            : ctx.resolver.resolve({ style: column.headerStyle }, `${origin}/columns/${String(index)}/headerStyle`, NEVER);
        if (header !== undefined)
            env.forward(header.diagnostics);
        return {
            id: column.id,
            header: column.header,
            ...(column.width === undefined ? {} : { width: column.width }),
            ...(column.align === undefined ? {} : { align: column.align }),
            style: resolved.style,
            ...(header === undefined ? {} : { headerStyle: header.style }),
        };
    });
    const headerStyle = node.headerStyle === undefined
        ? undefined
        : ctx.resolver.resolve({ style: node.headerStyle }, `${origin}/headerStyle`, NEVER);
    if (headerStyle !== undefined)
        env.forward(headerStyle.diagnostics);
    const staticCell = (cell, pointer, scope) => {
        const span = cell.span ?? 1;
        const style = cell.style === undefined
            ? undefined
            : ctx.resolver.resolve({ style: cell.style }, `${pointer}/style`, NEVER);
        if (style !== undefined)
            env.forward(style.diagnostics);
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
    const staticRow = (row, pointer) => {
        const style = row.style === undefined
            ? undefined
            : ctx.resolver.resolve({ style: row.style }, `${pointer}/style`, NEVER);
        if (style !== undefined)
            env.forward(style.diagnostics);
        return {
            cells: fitFooterRow(row.cells.map((cell, cellIndex) => staticCell(cell, `${pointer}/cells/${String(cellIndex)}`, tableScope)), columns.length),
            ...(style === undefined ? {} : { style: style.style }),
        };
    };
    const cellExpressions = visible.map(({ index, column }) => column.cell === undefined
        ? undefined
        : env.expression(column.cell, `${origin}/columns/${String(index)}/cell`));
    const cellBound = visible.map(({ column }) => typeof column.cell !== 'string');
    const bodyRows = staticRows.map((row, rowIndex) => staticRow(row, `${origin}/rows/${String(rowIndex)}`));
    const cursor = createItemCursor(ctx.scope, rows);
    for (let r = 0; r < rows.length; r += 1) {
        const scope = cursor.at(r);
        const cells = [];
        for (let c = 0; c < cellExpressions.length; c += 1) {
            const expression = cellExpressions[c];
            cells.push(expression === undefined
                ? { text: '', bound: false }
                : { text: env.binder.bindText(expression, scope).text, bound: cellBound[c] ?? true });
        }
        bodyRows.push({ cells });
    }
    const footer = (node.footer ?? []).map((row, rowIndex) => staticRow(row, `${origin}/footer/${String(rowIndex)}`));
    const emptyText = !hasContent && node.emptyState?.mode === 'message' ? (node.emptyState.text ?? '') : undefined;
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
    };
}
