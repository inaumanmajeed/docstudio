import type { NodeType } from '../template/types.js';
import type { ComponentDefinition, Registry } from './types.js';
type BuiltinType = Exclude<NodeType, 'component'>;
export declare const BUILTIN_TYPES: readonly BuiltinType[];
export declare function builtinDefinitions(): readonly ComponentDefinition[];
export declare function createDefaultRegistry(): Registry;
export {};
