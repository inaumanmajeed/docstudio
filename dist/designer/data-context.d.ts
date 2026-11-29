import { type DataSchema, type Diagnostic, type Expr, type JsonValue, type Limits, type Scope } from '../core/index.js';
import { type NodeIndex } from './model.js';
export type SchemaSource = 'supplied' | 'inferred' | 'none';
export interface DataContextOptions {
    readonly sampleData: unknown;
    readonly dataSchema?: DataSchema;
    readonly limits?: Limits;
    readonly sampleLimit?: number;
    readonly sampleProps?: JsonValue;
}
export interface DataContext {
    readonly sample: JsonValue;
    readonly schema: DataSchema | undefined;
    readonly schemaSource: SchemaSource;
    readonly props: JsonValue | undefined;
    readonly propsSchema: DataSchema | undefined;
    readonly diagnostics: readonly Diagnostic[];
}
export interface SchemaScope {
    readonly root: DataSchema | undefined;
    readonly current: DataSchema | undefined;
    readonly parents: readonly (DataSchema | undefined)[];
    readonly rows: DataSchema | undefined;
    readonly props: DataSchema | undefined;
}
export interface NodeScope {
    readonly schema: SchemaScope;
    readonly data: Scope | undefined;
    readonly depth: number;
    readonly hasRows: boolean;
}
export type ScopeSite = 'node' | 'row' | 'rows';
export interface PathChoice {
    readonly path: string;
    readonly type: string;
    readonly group: 'current' | 'root' | 'parent' | 'special';
}
export declare function createDataContext(options: DataContextOptions): DataContext;
export declare function ofScope(scope: NodeScope, source: Expr): NodeScope;
export declare function scopeFor(context: DataContext, index: NodeIndex, id: string, site?: ScopeSite): NodeScope;
export declare function pathChoices(scope: NodeScope): readonly PathChoice[];
export declare function filterChoices(choices: readonly PathChoice[], query: string, limit?: number): readonly PathChoice[];
export declare function unknownPathIn(expr: Expr, scope: NodeScope): boolean;
export interface Truncation {
    readonly path: string;
    readonly total: number;
    readonly shown: number;
}
export interface CappedSample {
    readonly data: JsonValue;
    readonly truncations: readonly Truncation[];
}
export declare function capSample(sample: JsonValue, cap: number): CappedSample;
