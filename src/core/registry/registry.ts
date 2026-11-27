import { createDiagnostic, type Diagnostic } from '../diagnostics.js';
import { isValidRegistryName } from './names.js';
import type { ComponentDefinition, Registry } from './types.js';

export interface Registration {
  readonly registered: boolean;
  readonly diagnostics: readonly Diagnostic[];
}

function freezeDefinition(definition: ComponentDefinition): ComponentDefinition {
  return Object.freeze({ ...definition, childSlots: Object.freeze([...definition.childSlots]) });
}

export function createRegistry(): Registry {
  const definitions = new Map<string, ComponentDefinition>();
  return {
    get: (type) => definitions.get(type),
    has: (type) => definitions.has(type),
    types: () => [...definitions.keys()],
    register(definition): boolean {
      if (!isValidRegistryName(definition.type) || definitions.has(definition.type)) return false;
      definitions.set(definition.type, freezeDefinition(definition));
      return true;
    },
  };
}

export function registerComponent(
  registry: Registry,
  definition: ComponentDefinition,
): Registration {
  if (!isValidRegistryName(definition.type)) {
    return {
      registered: false,
      diagnostics: [
        createDiagnostic(
          'INVALID_REGISTRATION',
          'error',
          `invalid component type "${definition.type}"`,
          '/type',
        ),
      ],
    };
  }
  if (registry.has(definition.type)) {
    return {
      registered: false,
      diagnostics: [
        createDiagnostic(
          'DUPLICATE_REGISTRATION',
          'error',
          `component "${definition.type}" is already registered`,
          '/type',
        ),
      ],
    };
  }
  return { registered: registry.register(definition), diagnostics: [] };
}
