import { createCollector, createDiagnostic } from '../diagnostics.js';
import { parseExpression } from '../expr/parse.js';
import { DEFAULT_LIMITS } from '../limits.js';
import { appendPointer } from '../pointer.js';
import { closestName, isKnown, itemsOf, resolveSegments, schemaTypes, } from './schema.js';
const UNKNOWN = { kind: 'unknown' };
const ARRAY_OF_UNKNOWN = { type: 'array' };
function baseSchema(node, context) {
    switch (node.base) {
        case 'root':
            return context.root;
        case 'current':
            return node.parents === 0 ? context.current : context.parents[node.parents - 1];
        case 'rows':
            return context.rows;
        case 'props':
        case 'index':
        case 'count':
            return undefined;
    }
}
function resolvePath(node, context) {
    const base = baseSchema(node, context);
    if (base === undefined)
        return UNKNOWN;
    const resolution = resolveSegments(base, node.segments);
    if (resolution.step.kind === 'found')
        return { kind: 'schema', schema: resolution.step.schema };
    if (resolution.step.kind === 'unknown')
        return UNKNOWN;
    return { kind: 'missing', failedAt: resolution.failedAt, known: resolution.step.known };
}
function describe(types) {
    return types.join(' or ');
}
export function checkBindings(template, schema, options = {}) {
    const limits = options.limits ?? DEFAULT_LIMITS;
    const collector = createCollector(limits.maxDiagnostics);
    const warn = (code, message, path) => {
        collector.add(createDiagnostic(code, 'warning', message, path));
    };
    const checkExpression = (input, pointer, context, expectation) => {
        const parsed = parseExpression(input, { limits, basePath: pointer });
        if (parsed.expression === undefined)
            return UNKNOWN;
        const root = parsed.expression.root;
        const pending = [
            { node: root, context, top: true },
        ];
        let result = UNKNOWN;
        for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
            const { node } = next;
            if (node.kind === 'literal')
                continue;
            if (node.kind === 'path') {
                const resolved = resolvePath(node, next.context);
                if (resolved.kind === 'missing') {
                    const segment = node.segments[resolved.failedAt];
                    const suggestion = segment === undefined ? undefined : closestName(segment.key, resolved.known);
                    warn('UNKNOWN_BINDING', `"${node.source}" is not in the data schema${suggestion === undefined ? '' : `; did you mean "${suggestion}"?`}`, node.pointer);
                }
                else if (resolved.kind === 'schema' && next.top) {
                    result = resolved;
                    reportType(node, resolved.schema, expectation);
                }
                if (node.fallback !== undefined) {
                    pending.push({ node: node.fallback, context: next.context, top: false });
                }
                continue;
            }
            const first = node.args[0];
            for (const arg of node.args)
                pending.push({ node: arg, context: next.context, top: false });
            if (node.of !== undefined) {
                const source = first?.kind === 'path' ? resolvePath(first, next.context) : UNKNOWN;
                const item = source.kind === 'schema' ? itemsOf(source.schema) : undefined;
                pending.push({
                    node: node.of,
                    context: {
                        root: next.context.root,
                        current: item,
                        parents: [next.context.current, ...next.context.parents],
                        rows: next.context.rows,
                    },
                    top: false,
                });
            }
        }
        return result;
    };
    const reportType = (node, resolved, expectation) => {
        if (!isKnown(resolved) || expectation === 'none')
            return;
        const types = schemaTypes(resolved);
        if (types.length === 0)
            return;
        if (expectation === 'text' && types.every((t) => t === 'object' || t === 'array')) {
            warn('BINDING_TYPE', `"${node.source}" holds ${describe(types)}, not text`, node.pointer);
        }
        if (expectation === 'collection' && !types.includes('array')) {
            warn('BINDING_TYPE', `"${node.source}" holds ${describe(types)}, not a list`, node.pointer);
        }
    };
    const itemContext = (context, source) => {
        const rows = source.kind === 'schema' ? source.schema : ARRAY_OF_UNKNOWN;
        return {
            root: context.root,
            current: itemsOf(rows),
            parents: [context.current, ...context.parents],
            rows,
        };
    };
    const rootContext = {
        root: schema,
        current: schema,
        parents: [],
        rows: undefined,
    };
    const pending = [];
    const pushAll = (nodes, pointer, context) => {
        for (let i = nodes.length - 1; i >= 0; i -= 1) {
            const node = nodes[i];
            if (node !== undefined)
                pending.push({ node, pointer: appendPointer(pointer, i), context });
        }
    };
    pushAll(template.page?.footer?.children ?? [], '/page/footer/children', rootContext);
    pushAll(template.page?.header?.children ?? [], '/page/header/children', rootContext);
    pushAll(template.body, '/body', rootContext);
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
        const { node, pointer, context } = next;
        const at = (key) => appendPointer(pointer, key);
        if (node.when !== undefined)
            checkExpression(node.when, at('when'), context, 'none');
        (node.styleWhen ?? []).forEach((entry, index) => {
            checkExpression(entry.when, `${at('styleWhen')}/${String(index)}/when`, context, 'none');
        });
        switch (node.type) {
            case 'text':
                node.content.forEach((segment, index) => {
                    checkExpression(segment, appendPointer(at('content'), index), context, 'text');
                });
                break;
            case 'qr':
            case 'barcode':
                checkExpression(node.value, at('value'), context, 'text');
                break;
            case 'repeater': {
                const source = checkExpression(node.source, at('source'), context, 'collection');
                pushAll(node.children, at('children'), itemContext(context, source));
                pushAll(node.empty ?? [], at('empty'), context);
                break;
            }
            case 'table': {
                const source = node.source === undefined
                    ? UNKNOWN
                    : checkExpression(node.source, at('source'), context, 'collection');
                const rowContext = itemContext(context, source);
                const tableContext = { ...context, rows: rowContext.rows };
                node.columns.forEach((column, index) => {
                    const columnPointer = appendPointer(at('columns'), index);
                    if (column.cell !== undefined) {
                        checkExpression(column.cell, appendPointer(columnPointer, 'cell'), rowContext, 'text');
                    }
                    if (column.visible !== undefined) {
                        checkExpression(column.visible, appendPointer(columnPointer, 'visible'), tableContext, 'none');
                    }
                });
                for (const key of ['rows', 'footer']) {
                    (node[key] ?? []).forEach((row, rowIndex) => {
                        row.cells.forEach((cell, cellIndex) => {
                            if (cell.expr === undefined)
                                return;
                            const cellPointer = appendPointer(appendPointer(appendPointer(appendPointer(at(key), rowIndex), 'cells'), cellIndex), 'expr');
                            checkExpression(cell.expr, cellPointer, tableContext, 'text');
                        });
                    });
                }
                break;
            }
            case 'stack':
            case 'row':
            case 'grid':
            case 'fixed':
            case 'section':
                pushAll(node.children, at('children'), context);
                break;
            case 'component':
                for (const [name, value] of Object.entries(node.props ?? {})) {
                    checkExpression(value, appendPointer(at('props'), name), context, 'none');
                }
                for (const [slot, children] of Object.entries(node.slots ?? {})) {
                    pushAll(children, appendPointer(at('slots'), slot), context);
                }
                break;
            case 'image':
            case 'divider':
            case 'shape':
            case 'pageNumber':
            case 'slot':
                break;
        }
    }
    return collector.list();
}
