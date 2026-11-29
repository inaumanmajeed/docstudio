import { type Limits } from '../limits.js';
import type { MigrationRegistry } from '../migration/registry.js';
import type { Registry } from '../registry/types.js';
import type { Template } from '../template/types.js';
import type { ComponentStore, ExpansionResult } from './types.js';
export interface ExpandOptions {
    readonly store: ComponentStore;
    readonly limits?: Limits;
    readonly registry?: Registry;
    readonly migrations?: MigrationRegistry;
    readonly formatters?: ReadonlyMap<string, unknown>;
}
export declare function expandComponents(template: Template, options: ExpandOptions): ExpansionResult;
