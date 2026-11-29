import { createDefaultRegistry } from '../registry/builtins.js';
import { parseComponentRef } from './refs.js';
function childArrays(node, registry) {
    const arrays = [];
    if (node.type === 'component') {
        for (const children of Object.values(node.slots ?? {}))
            arrays.push(children);
        return arrays;
    }
    for (const slot of registry.get(node.type)?.childSlots ?? []) {
        const value = Reflect.get(node, slot);
        if (Array.isArray(value)) {
            arrays.push(value.filter((item) => isNode(item)));
        }
    }
    return arrays;
}
function isNode(value) {
    return typeof value === 'object' && value !== null && 'type' in value && 'id' in value;
}
export function extractDependencies(template, registry = createDefaultRegistry()) {
    const found = new Map();
    for (const entry of template.imports ?? []) {
        found.set(entry.ref, { alias: entry.alias, imported: true, used: false });
    }
    const pending = [
        ...template.body,
        ...(template.page?.header?.children ?? []),
        ...(template.page?.footer?.children ?? []),
    ];
    for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
        if (node.type === 'component') {
            const existing = found.get(node.ref);
            if (existing === undefined) {
                found.set(node.ref, { alias: undefined, imported: false, used: true });
            }
            else {
                existing.used = true;
            }
        }
        for (const children of childArrays(node, registry))
            pending.push(...children);
    }
    return [...found.entries()]
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([ref, info]) => {
        const parsed = parseComponentRef(ref);
        return { ref, name: parsed.name, version: parsed.version, ...info };
    });
}
