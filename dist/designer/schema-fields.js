import { TEMPLATE_SCHEMA, isJsonValue, isPlainObject } from '../core/index.js';
const COMMON_KEYS = new Set([
    'id',
    'type',
    'name',
    'style',
    'styleRef',
    'styleWhen',
    'when',
    'frame',
    'break',
    'children',
    'empty',
    'slots',
    'slot',
    'props',
    'ref',
]);
function defs() {
    const value = TEMPLATE_SCHEMA.$defs;
    return isPlainObject(value) ? value : {};
}
function resolve(schema) {
    if (!isPlainObject(schema))
        return {};
    const ref = schema['$ref'];
    if (typeof ref === 'string' && ref.startsWith('#/$defs/')) {
        const target = defs()[ref.slice('#/$defs/'.length)];
        return isPlainObject(target) ? target : {};
    }
    return schema;
}
function numberBound(schema, key) {
    const value = schema[key];
    return typeof value === 'number' ? value : undefined;
}
function strings(values) {
    return Array.isArray(values) ? values.filter((v) => typeof v === 'string') : [];
}
function branches(schema) {
    const any = schema['anyOf'];
    return Array.isArray(any) ? any.map((entry) => resolve(entry)) : [];
}
function bounds(schema) {
    const min = numberBound(schema, 'minimum');
    const max = numberBound(schema, 'maximum');
    return { ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) };
}
export function fieldFromSchema(key, raw, required) {
    const original = isPlainObject(raw) ? raw : {};
    const refName = typeof original['$ref'] === 'string' ? original['$ref'] : '';
    const schema = resolve(raw);
    if (refName === '#/$defs/color')
        return { key, kind: 'color', required };
    if (refName === '#/$defs/size')
        return { key, kind: 'size', required };
    if (refName === '#/$defs/expr')
        return { key, kind: 'json', required, expression: true };
    const enumeration = strings(schema['enum']);
    if (enumeration.length > 0)
        return { key, kind: 'select', options: enumeration, required };
    if (schema['type'] === 'boolean')
        return { key, kind: 'boolean', required };
    if (schema['type'] === 'integer')
        return { key, kind: 'integer', ...bounds(schema), required };
    if (schema['type'] === 'number')
        return { key, kind: 'number', ...bounds(schema), required };
    if (schema['type'] === 'string')
        return { key, kind: 'text', required };
    const parts = branches(schema);
    const presets = parts.flatMap((part) => strings(part['enum']));
    if (presets.length > 0)
        return { key, kind: 'select', options: presets, required };
    const number = parts.find((part) => part['type'] === 'number');
    if (number !== undefined)
        return { key, kind: 'number', ...bounds(number), required };
    const text = parts.find((part) => part['type'] === 'string');
    if (text !== undefined)
        return { key, kind: 'text', required };
    return { key, kind: 'json', required };
}
function fieldsOf(definition, skip) {
    const properties = definition['properties'];
    if (!isPlainObject(properties))
        return [];
    const required = new Set(strings(definition['required']));
    return Object.keys(properties)
        .filter((key) => !skip.has(key))
        .map((key) => fieldFromSchema(key, properties[key], required.has(key)));
}
export function nodeFields(type) {
    const definition = defs()[`node_${type}`];
    if (!isPlainObject(definition))
        return [];
    return fieldsOf(definition, COMMON_KEYS);
}
export function styleFields() {
    const style = defs()['style'];
    return isPlainObject(style) ? fieldsOf(style, new Set()) : [];
}
export function frameFields() {
    const frame = defs()['frame'];
    return isPlainObject(frame) ? fieldsOf(frame, new Set()) : [];
}
export function sizeFields() {
    const node = defs()['node_text'];
    if (!isPlainObject(node))
        return [];
    return fieldsOf(node, new Set([...COMMON_KEYS, 'content'])).filter((field) => field.key === 'width' || field.key === 'height');
}
export function parseFieldValue(field, input) {
    const trimmed = input.trim();
    if (trimmed === '') {
        return field.required
            ? { ok: false, message: 'a value is required' }
            : { ok: true, value: undefined };
    }
    switch (field.kind) {
        case 'text':
        case 'color':
            return { ok: true, value: input };
        case 'select':
            return field.options?.includes(trimmed) === true
                ? { ok: true, value: trimmed }
                : { ok: false, message: 'choose one of the listed values' };
        case 'boolean':
            return { ok: true, value: trimmed === 'true' };
        case 'number':
        case 'integer': {
            const value = Number(trimmed);
            if (!Number.isFinite(value))
                return { ok: false, message: 'enter a number' };
            if (field.kind === 'integer' && !Number.isInteger(value)) {
                return { ok: false, message: 'enter a whole number' };
            }
            if (field.min !== undefined && value < field.min) {
                return { ok: false, message: `minimum is ${String(field.min)}` };
            }
            if (field.max !== undefined && value > field.max) {
                return { ok: false, message: `maximum is ${String(field.max)}` };
            }
            return { ok: true, value };
        }
        case 'size': {
            if (/^(auto|[0-9]+(\.[0-9]+)?%)$/.test(trimmed))
                return { ok: true, value: trimmed };
            const value = Number(trimmed);
            return Number.isFinite(value) && value >= 0 && value <= 10000
                ? { ok: true, value }
                : { ok: false, message: 'enter millimetres, a percentage or auto' };
        }
        case 'json': {
            try {
                const parsed = JSON.parse(trimmed);
                return isJsonValue(parsed)
                    ? { ok: true, value: parsed }
                    : { ok: false, message: 'enter valid JSON' };
            }
            catch {
                return { ok: false, message: 'enter valid JSON' };
            }
        }
    }
}
function property(schema, key) {
    const properties = schema['properties'];
    return isPlainObject(properties) ? resolve(properties[key]) : {};
}
export function templateFields() {
    const root = TEMPLATE_SCHEMA;
    const config = property(root, 'config');
    const page = property(config, 'page');
    const result = [];
    const pageProps = page['properties'];
    if (isPlainObject(pageProps)) {
        for (const key of Object.keys(pageProps)) {
            result.push({
                path: ['config', 'page', key],
                spec: fieldFromSchema(key, pageProps[key], false),
            });
        }
    }
    for (const key of ['locale', 'missingData', 'theme']) {
        const configProps = config['properties'];
        if (isPlainObject(configProps)) {
            result.push({ path: ['config', key], spec: fieldFromSchema(key, configProps[key], false) });
        }
    }
    for (const key of ['name', 'description']) {
        const rootProps = root['properties'];
        if (isPlainObject(rootProps)) {
            result.push({ path: [key], spec: fieldFromSchema(key, rootProps[key], false) });
        }
    }
    return result;
}
