import type { NodeType } from '../template/types.js';
import { createRegistry } from './registry.js';
import type { ComponentCategory, ComponentDefinition, Registry } from './types.js';

type BuiltinType = Exclude<NodeType, 'component'>;

interface BuiltinSpec {
  readonly category: ComponentCategory;
  readonly childSlots: readonly string[];
}

const leaf: BuiltinSpec = { category: 'leaf', childSlots: [] };
const container: BuiltinSpec = { category: 'container', childSlots: ['children'] };

const BUILTIN_SPECS: Readonly<Record<BuiltinType, BuiltinSpec>> = {
  text: leaf,
  image: leaf,
  divider: leaf,
  shape: leaf,
  pageNumber: leaf,
  slot: leaf,
  qr: leaf,
  barcode: leaf,
  checkbox: leaf,
  icon: leaf,
  stack: container,
  row: container,
  grid: container,
  fixed: container,
  section: container,
  table: { category: 'data', childSlots: [] },
  fieldList: { category: 'data', childSlots: [] },
  repeater: { category: 'data', childSlots: ['children', 'empty'] },
};

export const BUILTIN_TYPES: readonly BuiltinType[] = Object.freeze(
  Object.keys(BUILTIN_SPECS).filter((key): key is BuiltinType => key in BUILTIN_SPECS),
);

export function builtinDefinitions(): readonly ComponentDefinition[] {
  return BUILTIN_TYPES.map((type) => ({ type, ...BUILTIN_SPECS[type] }));
}

export function createDefaultRegistry(): Registry {
  const registry = createRegistry();
  for (const definition of builtinDefinitions()) registry.register(definition);
  return registry;
}
