import { isPlainObject } from '../json.js';
import { itemsOf, propertiesOf, schemaTypes } from './schema.js';
const DEFAULT_SAMPLE_LIMIT = 1000;
function dictionary() {
    const map = {};
    Object.setPrototypeOf(map, null);
    return map;
}
function typeOf(value) {
    if (value === null)
        return 'null';
    if (Array.isArray(value))
        return 'array';
    if (typeof value === 'object')
        return 'object';
    if (typeof value === 'number')
        return Number.isInteger(value) ? 'integer' : 'number';
    return typeof value;
}
function typeField(types) {
    const folded = new Set(types);
    if (folded.has('number'))
        folded.delete('integer');
    const sorted = [...folded].sort();
    return sorted.length === 1 ? (sorted[0] ?? 'null') : sorted;
}
function mergeTypes(a, b) {
    return typeField(new Set([...schemaTypes(a), ...schemaTypes(b)]));
}
function requiredOf(schema) {
    const value = schema['required'];
    return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];
}
export function mergeSchemas(a, b) {
    const merged = { type: mergeTypes(a, b) };
    const aProps = propertiesOf(a);
    const bProps = propertiesOf(b);
    if (aProps !== undefined || bProps !== undefined) {
        const properties = dictionary();
        const keys = new Set([...Object.keys(aProps ?? {}), ...Object.keys(bProps ?? {})]);
        for (const key of keys) {
            const left = aProps !== undefined && Object.hasOwn(aProps, key) ? aProps[key] : undefined;
            const right = bProps !== undefined && Object.hasOwn(bProps, key) ? bProps[key] : undefined;
            const leftSchema = left !== undefined && isPlainObject(left) ? left : undefined;
            const rightSchema = right !== undefined && isPlainObject(right) ? right : undefined;
            const value = leftSchema !== undefined && rightSchema !== undefined
                ? mergeSchemas(leftSchema, rightSchema)
                : (leftSchema ?? rightSchema ?? {});
            Object.defineProperty(properties, key, {
                value,
                enumerable: true,
                writable: true,
                configurable: true,
            });
        }
        merged['properties'] = properties;
        const aRequired = new Set(requiredOf(a));
        const bRequired = new Set(requiredOf(b));
        const aHas = aProps !== undefined;
        const bHas = bProps !== undefined;
        const required = [...keys].filter((key) => (!aHas || aRequired.has(key)) && (!bHas || bRequired.has(key)));
        if (required.length > 0)
            merged['required'] = required.sort();
    }
    const aItems = itemsOf(a);
    const bItems = itemsOf(b);
    if (aItems !== undefined || bItems !== undefined) {
        merged['items'] =
            aItems !== undefined && bItems !== undefined
                ? mergeSchemas(aItems, bItems)
                : (aItems ?? bItems ?? {});
    }
    return merged;
}
function inferValue(value, sampleLimit) {
    if (Array.isArray(value)) {
        const schema = { type: 'array' };
        let items;
        const count = Math.min(value.length, sampleLimit);
        for (let i = 0; i < count; i += 1) {
            const item = value[i];
            if (item === undefined)
                continue;
            const inferred = inferValue(item, sampleLimit);
            items = items === undefined ? inferred : mergeSchemas(items, inferred);
        }
        if (items !== undefined)
            schema['items'] = items;
        return schema;
    }
    if (value !== null && typeof value === 'object') {
        const properties = dictionary();
        const keys = Object.keys(value).sort();
        for (const key of keys) {
            const member = value[key];
            if (member === undefined)
                continue;
            Object.defineProperty(properties, key, {
                value: inferValue(member, sampleLimit),
                enumerable: true,
                writable: true,
                configurable: true,
            });
        }
        const schema = { type: 'object', properties };
        if (keys.length > 0)
            schema['required'] = keys;
        return schema;
    }
    return { type: typeOf(value) === 'integer' ? 'integer' : typeOf(value) };
}
export function inferDataSchema(sample, options = {}) {
    return inferValue(sample, options.sampleLimit ?? DEFAULT_SAMPLE_LIMIT);
}
