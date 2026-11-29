import { createRegistry } from './registry.js';
const leaf = { category: 'leaf', childSlots: [] };
const container = { category: 'container', childSlots: ['children'] };
const BUILTIN_SPECS = {
    text: leaf,
    image: leaf,
    divider: leaf,
    shape: leaf,
    pageNumber: leaf,
    slot: leaf,
    qr: leaf,
    barcode: leaf,
    stack: container,
    row: container,
    grid: container,
    fixed: container,
    section: container,
    table: { category: 'data', childSlots: [] },
    repeater: { category: 'data', childSlots: ['children', 'empty'] },
};
export const BUILTIN_TYPES = Object.freeze(Object.keys(BUILTIN_SPECS).filter((key) => key in BUILTIN_SPECS));
export function builtinDefinitions() {
    return BUILTIN_TYPES.map((type) => ({ type, ...BUILTIN_SPECS[type] }));
}
export function createDefaultRegistry() {
    const registry = createRegistry();
    for (const definition of builtinDefinitions())
        registry.register(definition);
    return registry;
}
