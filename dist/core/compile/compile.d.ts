import type { ComponentStore } from '../composite/types.js';
import { type Diagnostic } from '../diagnostics.js';
import { type FormatterRegistry } from '../expr/evaluate.js';
import { type Limits } from '../limits.js';
import type { MigrationRegistry } from '../migration/registry.js';
import { type Rdt } from '../rdt/types.js';
import type { Registry } from '../registry/types.js';
import type { DataSchema } from '../schema-assist/schema.js';
import { type CompileMeta, type CompileTrace } from './meta.js';
export interface CompileOptions {
    readonly template: unknown;
    readonly data: unknown;
    readonly config?: unknown;
    readonly components?: ComponentStore;
    readonly registry?: Registry;
    readonly formatters?: FormatterRegistry;
    readonly migrations?: MigrationRegistry;
    readonly limits?: Limits;
    readonly dataSchema?: DataSchema;
    readonly trace?: boolean;
    readonly hash?: {
        readonly tree?: boolean;
        readonly data?: boolean;
    };
}
export interface CompileResult {
    readonly ok: boolean;
    readonly tree: Rdt | undefined;
    readonly diagnostics: readonly Diagnostic[];
    readonly meta: CompileMeta | undefined;
    readonly trace: CompileTrace | undefined;
}
export declare function compile(options: CompileOptions): CompileResult;
