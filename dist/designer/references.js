import { parseComponentRef } from '../core/index.js';
import { isJsonObject } from './model.js';
const MAX_VISITED = 200_000;
export function referencesOf(template) {
    const found = new Set();
    const stack = [template];
    let visited = 0;
    for (let item = stack.pop(); item !== undefined && visited < MAX_VISITED; item = stack.pop()) {
        visited += 1;
        if (Array.isArray(item)) {
            for (const child of item)
                stack.push(child);
        }
        else if (isJsonObject(item)) {
            if (item['type'] === 'component' && typeof item['ref'] === 'string')
                found.add(item['ref']);
            const imports = item['imports'];
            if (Array.isArray(imports)) {
                for (const entry of imports) {
                    if (isJsonObject(entry) && typeof entry['ref'] === 'string')
                        found.add(entry['ref']);
                }
            }
            for (const value of Object.values(item)) {
                if (typeof value === 'object' && value !== null)
                    stack.push(value);
            }
        }
    }
    return [...found].sort();
}
export function findDependents(catalog, ref) {
    const entries = [...catalog.entries()];
    const edges = new Map();
    for (const entry of entries)
        edges.set(entry.id, referencesOf(entry.template));
    const result = new Map();
    const queue = [{ ref, via: [], direct: true }];
    const seen = new Set([ref]);
    for (let step = queue.shift(); step !== undefined; step = queue.shift()) {
        for (const entry of entries) {
            if (result.has(entry.id))
                continue;
            if (edges.get(entry.id)?.includes(step.ref) !== true)
                continue;
            result.set(entry.id, { id: entry.id, kind: entry.kind, direct: step.direct, via: step.via });
            if (entry.kind === 'component' && entry.ref !== undefined && !seen.has(entry.ref)) {
                seen.add(entry.ref);
                queue.push({ ref: entry.ref, via: [...step.via, entry.ref], direct: false });
            }
        }
    }
    return [...result.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
function mapRef(ref, match) {
    return typeof ref === 'string' ? match(ref) : undefined;
}
function rewriteNode(node, match, counter) {
    if (Array.isArray(node))
        return node.map((child) => rewriteNode(child, match, counter));
    if (!isJsonObject(node))
        return node;
    const next = {};
    for (const [key, value] of Object.entries(node)) {
        next[key] =
            typeof value === 'object' && value !== null ? rewriteNode(value, match, counter) : value;
    }
    if (node['type'] === 'component') {
        const replaced = mapRef(node['ref'], match);
        if (replaced !== undefined) {
            next['ref'] = replaced;
            counter.n += 1;
        }
    }
    return next;
}
export function rewriteReferences(document, match) {
    if (!isJsonObject(document))
        return { document, changed: 0 };
    const counter = { n: 0 };
    const body = rewriteNode(document['body'] ?? [], match, counter);
    const page = document['page'] === undefined ? undefined : rewriteNode(document['page'], match, counter);
    let imports = document['imports'];
    if (Array.isArray(imports)) {
        const seen = new Set();
        const rewritten = [];
        for (const entry of imports) {
            if (!isJsonObject(entry)) {
                rewritten.push(entry);
                continue;
            }
            const replaced = mapRef(entry['ref'], match);
            const ref = replaced ?? (typeof entry['ref'] === 'string' ? entry['ref'] : '');
            if (replaced !== undefined)
                counter.n += 1;
            if (seen.has(ref))
                continue;
            seen.add(ref);
            rewritten.push(replaced === undefined ? entry : { ...entry, ref: replaced });
        }
        imports = rewritten;
    }
    if (counter.n === 0)
        return { document, changed: 0 };
    const next = { ...document, body };
    if (page !== undefined)
        next['page'] = page;
    if (imports !== undefined)
        next['imports'] = imports;
    return { document: next, changed: counter.n };
}
export function repin(document, from, to) {
    return rewriteReferences(document, (ref) => (ref === from ? to : undefined));
}
export function repinAll(document, name, to) {
    const target = `${name}@${to}`;
    return rewriteReferences(document, (ref) => {
        const parsed = parseComponentRef(ref);
        return parsed.name === name && ref !== target ? target : undefined;
    });
}
export function uniqueAlias(imports, name) {
    const taken = new Set(imports.flatMap((entry) => isJsonObject(entry) && typeof entry['alias'] === 'string' ? [entry['alias']] : []));
    const stem = /^[A-Za-z]/.test(name) ? name : `c${name}`;
    if (!taken.has(stem))
        return stem.slice(0, 64);
    for (let counter = 2;; counter += 1) {
        const candidate = `${stem}${String(counter)}`.slice(0, 64);
        if (!taken.has(candidate))
            return candidate;
    }
}
export function addImport(document, ref) {
    if (!isJsonObject(document))
        return { document, changed: 0 };
    const imports = Array.isArray(document['imports']) ? [...document['imports']] : [];
    const present = imports.some((entry) => isJsonObject(entry) && entry['ref'] === ref);
    if (present)
        return { document, changed: 0 };
    const name = parseComponentRef(ref).name;
    imports.push({ alias: uniqueAlias(imports, name), ref });
    return { document: { ...document, imports }, changed: 1 };
}
