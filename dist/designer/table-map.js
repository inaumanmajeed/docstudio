import { createBinder, parseExpression, } from '../core/index.js';
import { isJsonObject } from './model.js';
export function allColumns(table) {
    const columns = table['columns'];
    return Array.isArray(columns) ? columns.filter(isJsonObject) : [];
}
export function visibleColumns(table, rowsScope, options = {}) {
    const binder = createBinder({
        ...(options.formatters === undefined ? {} : { formatters: options.formatters }),
        ...(options.limits === undefined ? {} : { limits: options.limits }),
    });
    const result = [];
    for (const column of allColumns(table)) {
        const id = column['id'];
        if (typeof id !== 'string')
            continue;
        const visible = column['visible'];
        let shown = true;
        if (visible !== undefined && rowsScope !== undefined) {
            const parsed = parseExpression(visible);
            if (parsed.expression !== undefined)
                shown = binder.condition(parsed.expression, rowsScope);
        }
        if (shown)
            result.push({ id, position: result.length, column });
    }
    return result;
}
export function columnAtPosition(columns, position) {
    return columns[position];
}
