import { createCollector, createDiagnostic } from '../diagnostics.js';
import { hashValue } from '../hash.js';
import { DEFAULT_LIMITS } from '../limits.js';
import { migrate } from '../migration/migrate.js';
import { appendPointer } from '../pointer.js';
import { createDefaultRegistry } from '../registry/builtins.js';
import { validateTemplate } from '../validation/template.js';
import { parseComponentRef } from './refs.js';
export function expandComponents(template, options) {
    const limits = options.limits ?? DEFAULT_LIMITS;
    const registry = options.registry ?? createDefaultRegistry();
    const collector = createCollector(limits.maxDiagnostics);
    const cache = new Map();
    const locks = new Map();
    let produced = 0;
    let exhausted = false;
    const report = (code, severity, message, path) => {
        collector.add(createDiagnostic(code, severity, message, path));
    };
    const load = (ref, path) => {
        if (cache.has(ref))
            return cache.get(ref);
        const loaded = loadComponent(ref, path);
        cache.set(ref, loaded);
        return loaded;
    };
    const loadComponent = (ref, path) => {
        const parsed = parseComponentRef(ref);
        if (parsed.version === undefined) {
            report('UNPINNED_COMPONENT', 'error', `component "${ref}" must be pinned to a version`, path);
            return undefined;
        }
        let record;
        try {
            record = options.store.get(parsed.name, parsed.version);
        }
        catch {
            report('COMPONENT_NOT_FOUND', 'error', `component "${ref}" could not be loaded`, path);
            return undefined;
        }
        if (record === undefined) {
            report('COMPONENT_NOT_FOUND', 'error', `component "${ref}" was not found`, path);
            return undefined;
        }
        const migrated = migrate(record.template, {
            limits,
            ...(options.migrations === undefined ? {} : { registry: options.migrations }),
        });
        if (migrated.template === undefined) {
            const first = migrated.diagnostics[0];
            report('COMPONENT_INVALID', 'error', `component "${ref}" cannot be migrated: ${first?.message ?? 'unknown problem'}`, path);
            return undefined;
        }
        const validation = validateTemplate(migrated.template, {
            limits,
            registry,
            allowProps: true,
            allowSlots: true,
            ...(options.formatters === undefined ? {} : { formatters: options.formatters }),
        });
        const template = validation.template;
        if (template === undefined) {
            const first = validation.diagnostics.find((d) => d.severity === 'error');
            report('COMPONENT_INVALID', 'error', `component "${ref}" is invalid: ${first?.message ?? 'unknown problem'} at ${first?.path ?? ''}`, path);
            return undefined;
        }
        if (template.page?.header !== undefined || template.page?.footer !== undefined) {
            report('COMPONENT_INVALID', 'warning', `component "${ref}" page furniture is ignored`, path);
        }
        const hash = hashValue(migrated.template, limits);
        if (hash.ok) {
            locks.set(ref, { ref, name: parsed.name, version: parsed.version, hash: hash.hash });
        }
        return { ref, template, slots: collectSlots(template.body, registry) };
    };
    const expandList = (nodes, pointer, context) => {
        const result = [];
        nodes.forEach((node, index) => {
            if (exhausted)
                return;
            const expanded = expandNode(node, appendPointer(pointer, index), context);
            for (const item of expanded)
                result.push(item);
        });
        return result;
    };
    const expandNode = (node, pointer, context) => {
        produced += 1;
        if (produced > limits.maxTemplateNodes) {
            if (!exhausted) {
                exhausted = true;
                report('LIMIT_EXCEEDED', 'error', `expansion produced more than ${String(limits.maxTemplateNodes)} nodes`, pointer);
            }
            return [];
        }
        const id = `${context.prefix}${node.id}`;
        const origin = `${context.originBase}${pointer}`;
        const list = (children, key) => expandList(children, appendPointer(pointer, key), context);
        switch (node.type) {
            case 'text':
            case 'image':
            case 'divider':
            case 'shape':
            case 'table':
            case 'pageNumber':
            case 'qr':
            case 'barcode':
                return [{ ...node, id, origin }];
            case 'stack':
            case 'row':
            case 'grid':
            case 'fixed':
            case 'section':
                return [{ ...node, id, origin, children: list(node.children, 'children') }];
            case 'repeater': {
                const { children, empty, ...rest } = node;
                return [
                    {
                        ...rest,
                        id,
                        origin,
                        children: list(children, 'children'),
                        ...(empty === undefined ? {} : { empty: list(empty, 'empty') }),
                    },
                ];
            }
            case 'slot': {
                const content = context.slotContent?.get(node.slot) ?? [];
                return [{ type: 'slotContent', id, name: node.slot, origin, children: content }];
            }
            case 'component':
                return expandComponent(node, pointer, id, origin, context);
        }
    };
    const expandComponent = (node, pointer, id, origin, context) => {
        const { ref, slots, props, ...base } = node;
        const refPointer = appendPointer(pointer, 'ref');
        if (context.depth >= limits.maxCompositeDepth) {
            report('LIMIT_EXCEEDED', 'error', `components are nested deeper than ${String(limits.maxCompositeDepth)}`, refPointer);
            return [];
        }
        if (context.stack.includes(node.ref)) {
            report('COMPOSITE_CYCLE', 'error', `component cycle: ${[...context.stack, node.ref].join(' > ')}`, refPointer);
            return [];
        }
        const component = load(node.ref, refPointer);
        if (component === undefined)
            return [];
        const slotContent = new Map();
        for (const [name, children] of Object.entries(slots ?? {})) {
            const slotPointer = appendPointer(appendPointer(pointer, 'slots'), name);
            if (!component.slots.has(name)) {
                report('UNKNOWN_SLOT', 'warning', `component "${node.ref}" has no slot "${name}"`, slotPointer);
            }
            slotContent.set(name, expandList(children, slotPointer, context));
        }
        const children = expandList(component.template.body, '/body', {
            depth: context.depth + 1,
            stack: [...context.stack, node.ref],
            prefix: `${id}:`,
            originBase: `${component.ref}#`,
            slotContent,
        });
        return [
            {
                ...base,
                type: 'componentScope',
                id,
                ref,
                ...(props === undefined ? {} : { props }),
                origin,
                children,
            },
        ];
    };
    const root = { depth: 0, stack: [], prefix: '', originBase: '', slotContent: undefined };
    const region = (value, pointer) => value === undefined
        ? undefined
        : { height: value.height, children: expandList(value.children, pointer, root) };
    const header = region(template.page?.header, '/page/header/children');
    const footer = region(template.page?.footer, '/page/footer/children');
    const body = expandList(template.body, '/body', root);
    return {
        expanded: { source: template, body, header, footer },
        locks: [...locks.values()].sort((a, b) => (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0)),
        diagnostics: collector.list(),
    };
}
function collectSlots(body, registry) {
    const names = new Set();
    const pending = [...body];
    for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
        if (node.type === 'slot') {
            names.add(node.slot);
            continue;
        }
        if (node.type === 'component') {
            for (const children of Object.values(node.slots ?? {}))
                pending.push(...children);
            continue;
        }
        for (const slot of registry.get(node.type)?.childSlots ?? []) {
            const value = Reflect.get(node, slot);
            if (Array.isArray(value)) {
                for (const child of value) {
                    if (isTemplateNode(child))
                        pending.push(child);
                }
            }
        }
    }
    return names;
}
function isTemplateNode(value) {
    return typeof value === 'object' && value !== null && 'type' in value && 'id' in value;
}
