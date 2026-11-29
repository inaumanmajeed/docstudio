import { type Diagnostic } from '../diagnostics.js';
import type { JsonObject } from '../json.js';
export interface Migration {
    readonly from: string;
    readonly to: string;
    readonly apply: (template: JsonObject) => JsonObject;
}
export interface MigrationRegistry {
    register(migration: Migration): Diagnostic | undefined;
    from(version: string): Migration | undefined;
    list(): readonly Migration[];
}
export declare function createMigrationRegistry(initial?: readonly Migration[]): MigrationRegistry;
