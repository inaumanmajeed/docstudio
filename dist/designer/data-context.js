import { checkJsonData, DEFAULT_LIMITS, enterItem, evaluateExpression, inferDataSchema, isJsonValue, listBindingPaths, parseExpression, resolveSegments, rootScope, } from '../core/index.js';
import { isExpr } from './expression-edit.js';
import { isJsonObject } from './model.js';
const EMPTY_SAMPLE = {};
const MAX_CHOICES = 500;
const ARRAY_SCHEMA = { type: 'array' };
function isRecord(value) {
    return isJsonObject(value);
}
export function createDataContext(options) {
    const limits = options.limits ?? DEFAULT_LIMITS;
    const diagnostics = [];
    let sample = EMPTY_SAMPLE;
    if (options.sampleData === undefined) {
        sample = EMPTY_SAMPLE;
    }
    else if (!isJsonValue(options.sampleData)) {
        diagnostics.push({
            code: 'INVALID_JSON_VALUE',
            severity: 'error',
            message: 'the sample data is not JSON',
            path: '',
        });
    }
    else {
        const checked = checkJsonData(options.sampleData, limits);
        diagnostics.push(...checked);
        if (!checked.some((entry) => entry.severity === 'error'))
            sample = options.sampleData;
    }
    const props = options.sampleProps !== undefined &&
        isJsonValue(options.sampleProps) &&
        checkJsonData(options.sampleProps, limits).every((entry) => entry.severity !== 'error')
        ? options.sampleProps
        : undefined;
    const propsSchema = props === undefined || !isJsonObject(props) ? undefined : inferDataSchema(props);
    const common = { sample, props, propsSchema, diagnostics };
    if (options.dataSchema !== undefined) {
        return { ...common, schema: options.dataSchema, schemaSource: 'supplied' };
    }
    const hasData = sample !== null &&
        typeof sample === 'object' &&
        (Array.isArray(sample) ? sample.length > 0 : Object.keys(sample).length > 0);
    if (!hasData)
        return { ...common, schema: undefined, schemaSource: 'none' };
    const inferOptions = options.sampleLimit === undefined ? {} : { sampleLimit: options.sampleLimit };
    return {
        ...common,
        schema: inferDataSchema(sample, inferOptions),
        schemaSource: 'inferred',
    };
}
function pathNodeOf(expr) {
    const parsed = parseExpression(expr);
    const root = parsed.expression?.root;
    return root !== undefined && root.kind === 'path' ? root : undefined;
}
function schemaOfExpression(expr, scope) {
    const node = pathNodeOf(expr);
    if (node === undefined)
        return undefined;
    let base;
    switch (node.base) {
        case 'root':
            base = scope.root;
            break;
        case 'current':
            base = node.parents === 0 ? scope.current : scope.parents[node.parents - 1];
            break;
        case 'rows':
            base = scope.rows;
            break;
        case 'props':
            base = scope.props;
            break;
        case 'index':
        case 'count':
            base = undefined;
            break;
    }
    if (base === undefined)
        return undefined;
    const resolution = resolveSegments(base, node.segments);
    return resolution.step.kind === 'found' ? resolution.step.schema : undefined;
}
function itemSchema(rows) {
    const items = rows?.['items'];
    return isRecord(items) ? items : undefined;
}
export function ofScope(scope, source) {
    const rows = schemaOfExpression(source, scope.schema);
    return {
        schema: {
            root: scope.schema.root,
            current: itemSchema(rows),
            parents: [scope.schema.current, ...scope.schema.parents],
            rows: scope.schema.rows,
            props: scope.schema.props,
        },
        data: undefined,
        depth: scope.depth + 1,
        hasRows: scope.hasRows,
    };
}
function enter(scope, source, site) {
    const rowsSchema = schemaOfExpression(source, scope.schema) ?? ARRAY_SCHEMA;
    const parsed = parseExpression(source);
    let rows;
    if (parsed.expression !== undefined && scope.data !== undefined) {
        const value = evaluateExpression(parsed.expression, scope.data).value;
        if (Array.isArray(value))
            rows = value;
    }
    const first = rows?.[0];
    const schema = site === 'rows'
        ? { ...scope.schema, rows: rowsSchema }
        : {
            root: scope.schema.root,
            current: itemSchema(rowsSchema),
            parents: [scope.schema.current, ...scope.schema.parents],
            rows: rowsSchema,
            props: scope.schema.props,
        };
    if (site === 'rows') {
        return {
            schema,
            data: scope.data === undefined ? undefined : { ...scope.data, rows },
            depth: scope.depth,
            hasRows: true,
        };
    }
    return {
        schema,
        data: scope.data === undefined || rows === undefined || first === undefined
            ? undefined
            : enterItem(scope.data, first, 0, rows),
        depth: scope.depth + 1,
        hasRows: true,
    };
}
export function scopeFor(context, index, id, site = 'node') {
    const chain = [];
    let entry = index.entries.get(id);
    while (entry !== undefined) {
        const container = entry.container;
        if (container.kind !== 'node' && container.kind !== 'slot')
            break;
        const owner = index.entries.get(container.id);
        if (owner === undefined)
            break;
        if (owner.type === 'repeater' && container.kind === 'node' && container.list === 'children') {
            chain.push(owner.id);
        }
        entry = owner;
    }
    let scope = {
        schema: {
            root: context.schema,
            current: context.schema,
            parents: [],
            rows: undefined,
            props: context.propsSchema,
        },
        data: rootScope(context.sample, context.props),
        depth: 0,
        hasRows: false,
    };
    for (const ownerId of chain.reverse()) {
        const owner = index.entries.get(ownerId);
        const source = owner?.node['source'];
        scope = enter(scope, isExpr(source) ? source : null, 'row');
    }
    if (site !== 'node') {
        const own = index.entries.get(id);
        const source = own?.node['source'];
        if (own !== undefined && (own.type === 'table' || own.type === 'repeater')) {
            scope = enter(scope, isExpr(source) ? source : null, site);
        }
    }
    return scope;
}
function typeOfSchema(schema) {
    const declared = schema['type'];
    if (typeof declared === 'string')
        return declared;
    if (Array.isArray(declared)) {
        return (declared.filter((item) => typeof item === 'string').join('|') || 'unknown');
    }
    return 'unknown';
}
export function pathChoices(scope) {
    const choices = [];
    const add = (prefix, schema, group) => {
        if (schema === undefined)
            return;
        for (const entry of listBindingPaths(schema, { maxPaths: MAX_CHOICES })) {
            if (choices.length >= MAX_CHOICES)
                return;
            const joined = entry.path.startsWith('[')
                ? `${prefix.replace(/\.$/, '')}${entry.path}`
                : `${prefix}${entry.path}`;
            choices.push({ path: joined, type: entry.type, group });
        }
    };
    add('', scope.schema.current, 'current');
    if (scope.depth > 0) {
        add('$root.', scope.schema.root, 'root');
        scope.schema.parents.forEach((parent, level) => {
            add('$parent.'.repeat(level + 1), parent, 'parent');
        });
    }
    add('$props.', scope.schema.props, 'special');
    if (scope.depth > 0) {
        choices.push({ path: '$index', type: 'number', group: 'special' });
        choices.push({ path: '$count', type: 'number', group: 'special' });
    }
    if (scope.hasRows) {
        choices.push({
            path: '$rows',
            type: scope.schema.rows === undefined ? 'array' : typeOfSchema(scope.schema.rows),
            group: 'special',
        });
    }
    return choices;
}
export function filterChoices(choices, query, limit = 50) {
    const needle = query.trim().toLowerCase();
    const matches = needle === ''
        ? choices
        : choices.filter((choice) => choice.path.toLowerCase().includes(needle));
    return matches.slice(0, limit);
}
export function unknownPathIn(expr, scope) {
    const node = pathNodeOf(expr);
    if (node === undefined)
        return false;
    let base;
    switch (node.base) {
        case 'root':
            base = scope.schema.root;
            break;
        case 'current':
            base = node.parents === 0 ? scope.schema.current : scope.schema.parents[node.parents - 1];
            break;
        case 'rows':
            base = scope.schema.rows;
            break;
        case 'props':
            base = scope.schema.props;
            break;
        case 'index':
        case 'count':
            base = undefined;
            break;
    }
    if (base === undefined)
        return false;
    return resolveSegments(base, node.segments).step.kind === 'missing';
}
const MAX_TRUNCATIONS = 20;
const MAX_CAP_DEPTH = 64;
export function capSample(sample, cap) {
    const truncations = [];
    const limit = Math.max(1, Math.floor(cap));
    const visit = (value, path, depth) => {
        if (depth > MAX_CAP_DEPTH)
            return value;
        if (Array.isArray(value)) {
            const kept = value.length > limit ? value.slice(0, limit) : value;
            if (value.length > limit && truncations.length < MAX_TRUNCATIONS) {
                truncations.push({
                    path: path === '' ? '(root)' : path,
                    total: value.length,
                    shown: limit,
                });
            }
            let changed = kept !== value;
            const next = kept.map((item, position) => {
                const result = visit(item, `${path}[${String(position)}]`, depth + 1);
                if (result !== item)
                    changed = true;
                return result;
            });
            return changed ? next : value;
        }
        if (value !== null && typeof value === 'object') {
            let changed = false;
            const next = {};
            for (const key of Object.keys(value)) {
                const child = value[key];
                if (child === undefined)
                    continue;
                const result = visit(child, path === '' ? key : `${path}.${key}`, depth + 1);
                if (result !== child)
                    changed = true;
                next[key] = result;
            }
            return changed ? next : value;
        }
        return value;
    };
    const data = visit(sample, '', 0);
    return { data, truncations };
}
