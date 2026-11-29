import { type Diagnostic } from '../diagnostics.js';
import { type JsonObject } from '../json.js';
import { type Limits } from '../limits.js';
import { type MigrationRegistry } from './registry.js';
export interface AppliedMigration {
    readonly from: string;
    readonly to: string;
}
export interface MigrateOptions {
    readonly registry?: MigrationRegistry;
    readonly target?: string;
    readonly limits?: Limits;
}
export interface MigrationResult {
    readonly template: JsonObject | undefined;
    readonly applied: readonly AppliedMigration[];
    readonly diagnostics: readonly Diagnostic[];
}
export declare function migrate(input: unknown, options?: MigrateOptions): MigrationResult;
