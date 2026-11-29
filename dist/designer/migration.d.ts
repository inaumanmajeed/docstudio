import { type Diagnostic, type JsonValue, type MigrationRegistry, type Registry } from '../core/index.js';
export type MigrationStatus = 'current' | 'migrated' | 'failed';
export interface MigrationOutcome {
    readonly status: MigrationStatus;
    readonly original: JsonValue;
    readonly document: JsonValue;
    readonly applied: readonly {
        readonly from: string;
        readonly to: string;
    }[];
    readonly diagnostics: readonly Diagnostic[];
}
export declare function prepareTemplate(input: unknown, migrations: MigrationRegistry | undefined, registry?: Registry): MigrationOutcome;
export declare function isPending(outcome: MigrationOutcome | undefined, document: JsonValue): boolean;
