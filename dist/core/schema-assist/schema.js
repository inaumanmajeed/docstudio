import { isPlainObject } from '../json.js';
const UNKNOWN = { kind: 'unknown' };
export function schemaTypes(schema) {
    const declared = schema['type'];
    if (typeof declared === 'string')
        return [declared];
    if (Array.isArray(declared)) {
        return declared.filter((item) => typeof item === 'string');
    }
    return [];
}
function asSchema(value) {
    return value !== undefined && isPlainObject(value) ? value : undefined;
}
export function propertiesOf(schema) {
    return asSchema(schema['properties']);
}
export function itemsOf(schema) {
    return asSchema(schema['items']);
}
export function isKnown(schema) {
    return (schemaTypes(schema).length > 0 ||
        propertiesOf(schema) !== undefined ||
        itemsOf(schema) !== undefined);
}
export function stepInto(schema, segment) {
    if (!isKnown(schema))
        return UNKNOWN;
    const types = schemaTypes(schema);
    const properties = propertiesOf(schema);
    if (segment.index >= 0 && (types.includes('array') || itemsOf(schema) !== undefined)) {
        const items = itemsOf(schema);
        return items === undefined ? UNKNOWN : { kind: 'found', schema: items };
    }
    if (properties !== undefined && Object.hasOwn(properties, segment.key)) {
        const property = asSchema(properties[segment.key]);
        return property === undefined ? UNKNOWN : { kind: 'found', schema: property };
    }
    const additional = asSchema(schema['additionalProperties']);
    if (additional !== undefined)
        return { kind: 'found', schema: additional };
    if (properties === undefined &&
        types.includes('object') &&
        schema['additionalProperties'] !== false) {
        return UNKNOWN;
    }
    return { kind: 'missing', known: properties === undefined ? [] : Object.keys(properties) };
}
export function resolveSegments(schema, segments) {
    let current = schema;
    for (let i = 0; i < segments.length; i += 1) {
        const segment = segments[i];
        if (segment === undefined)
            break;
        const step = stepInto(current, segment);
        if (step.kind !== 'found')
            return { step, failedAt: i };
        current = step.schema;
    }
    return { step: { kind: 'found', schema: current }, failedAt: -1 };
}
function distance(a, b) {
    if (Math.abs(a.length - b.length) > 2)
        return 3;
    let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i += 1) {
        const row = [i];
        for (let j = 1; j <= b.length; j += 1) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            row.push(Math.min((row[j - 1] ?? 0) + 1, (previous[j] ?? 0) + 1, (previous[j - 1] ?? 0) + cost));
        }
        previous = row;
    }
    return previous[b.length] ?? 3;
}
export function closestName(name, candidates) {
    let best;
    let bestDistance = 3;
    for (const candidate of candidates) {
        const d = distance(name.toLowerCase(), candidate.toLowerCase());
        if (d < bestDistance) {
            best = candidate;
            bestDistance = d;
        }
    }
    return best;
}
