import { createDiagnostic } from '../diagnostics.js';
import { isValidRegistryName } from './names.js';
function freezeDefinition(definition) {
    return Object.freeze({ ...definition, childSlots: Object.freeze([...definition.childSlots]) });
}
export function createRegistry() {
    const definitions = new Map();
    return {
        get: (type) => definitions.get(type),
        has: (type) => definitions.has(type),
        types: () => [...definitions.keys()],
        register(definition) {
            if (!isValidRegistryName(definition.type) || definitions.has(definition.type))
                return false;
            definitions.set(definition.type, freezeDefinition(definition));
            return true;
        },
    };
}
export function registerComponent(registry, definition) {
    if (!isValidRegistryName(definition.type)) {
        return {
            registered: false,
            diagnostics: [
                createDiagnostic('INVALID_REGISTRATION', 'error', `invalid component type "${definition.type}"`, '/type'),
            ],
        };
    }
    if (registry.has(definition.type)) {
        return {
            registered: false,
            diagnostics: [
                createDiagnostic('DUPLICATE_REGISTRATION', 'error', `component "${definition.type}" is already registered`, '/type'),
            ],
        };
    }
    return { registered: registry.register(definition), diagnostics: [] };
}
