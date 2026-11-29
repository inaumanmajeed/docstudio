import type { Diagnostic } from '../diagnostics.js';
import type { ComponentLock } from '../composite/types.js';
import type { AppliedMigration } from '../migration/migrate.js';
import type { Rdt } from '../rdt/types.js';
import type { TraceEntry } from '../binding/types.js';
export interface CompileStats {
    readonly nodes: number;
    readonly tableRows: number;
    readonly cells: number;
    readonly textRuns: number;
}
export interface CompileMeta {
    readonly rdtVersion: Rdt['rdtVersion'];
    readonly schemaVersion: string;
    readonly migrations: readonly AppliedMigration[];
    readonly templateHash: string | undefined;
    readonly configHash: string | undefined;
    readonly dataHash: string | undefined;
    readonly treeHash: string | undefined;
    readonly components: readonly ComponentLock[];
    readonly stats: CompileStats;
    readonly errors: number;
    readonly warnings: number;
}
export interface CompileTrace {
    readonly entries: readonly TraceEntry[];
    readonly truncated: boolean;
}
export declare function statsOf(tree: Rdt): CompileStats;
export declare function countSeverities(diagnostics: readonly Diagnostic[]): {
    readonly errors: number;
    readonly warnings: number;
};
