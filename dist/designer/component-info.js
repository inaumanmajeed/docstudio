import { parseComponentRef } from '../core/index.js';
import { addImport } from './references.js';
import { isJsonObject } from './model.js';
import { uniqueId } from './factory.js';
const MAX_VISITED = 200_000;
const PROP_PATH = /^\$props\.([A-Za-z_][A-Za-z0-9_-]*)/;
function walk(template, visit) {
    const stack = [template];
    let visited = 0;
    for (let item = stack.pop(); item !== undefined && visited < MAX_VISITED; item = stack.pop()) {
        visited += 1;
        if (Array.isArray(item)) {
            for (const child of item)
                stack.push(child);
        }
        else if (isJsonObject(item)) {
            visit(item);
            for (const value of Object.values(item)) {
                if (typeof value === 'object' && value !== null)
                    stack.push(value);
            }
        }
    }
}
export function propNames(template) {
    const names = new Set();
    walk(template, (object) => {
        const path = object['path'];
        if (typeof path !== 'string')
            return;
        const match = PROP_PATH.exec(path);
        if (match?.[1] !== undefined)
            names.add(match[1]);
    });
    return [...names].sort();
}
export function slotNames(template) {
    const names = new Set();
    walk(template, (object) => {
        if (object['type'] === 'slot' && typeof object['slot'] === 'string')
            names.add(object['slot']);
    });
    return [...names].sort();
}
export function declaredSlots(library, ref) {
    if (library === undefined || typeof ref !== 'string')
        return [];
    const parsed = parseComponentRef(ref);
    if (parsed.version === undefined)
        return [];
    const record = library.get(parsed.name, parsed.version);
    return record === undefined ? [] : slotNames(record.template);
}
export function planInstance(document, index, ref, props = []) {
    const imported = addImport(document, ref).document;
    const name = parseComponentRef(ref).name;
    const id = uniqueId(index, name, new Set());
    const node = { id, type: 'component', ref };
    if (props.length > 0)
        node['props'] = Object.fromEntries(props.map((prop) => [prop, '']));
    return { document: imported, node };
}
export function importsOf(document) {
    if (!isJsonObject(document))
        return [];
    const imports = document['imports'];
    return Array.isArray(imports) ? [...imports] : [];
}
