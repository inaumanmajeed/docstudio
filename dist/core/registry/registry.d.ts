import { type Diagnostic } from '../diagnostics.js';
import type { ComponentDefinition, Registry } from './types.js';
export interface Registration {
    readonly registered: boolean;
    readonly diagnostics: readonly Diagnostic[];
}
export declare function createRegistry(): Registry;
export declare function registerComponent(registry: Registry, definition: ComponentDefinition): Registration;
