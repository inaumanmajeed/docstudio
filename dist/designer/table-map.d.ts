import { type FormatterRegistry, type JsonObject, type Limits, type Scope } from '../core/index.js';
export interface MappedColumn {
    readonly id: string;
    readonly position: number;
    readonly column: JsonObject;
}
export interface VisibleOptions {
    readonly formatters?: FormatterRegistry;
    readonly limits?: Limits;
}
export declare function allColumns(table: JsonObject): readonly JsonObject[];
export declare function visibleColumns(table: JsonObject, rowsScope: Scope | undefined, options?: VisibleOptions): readonly MappedColumn[];
export declare function columnAtPosition(columns: readonly MappedColumn[], position: number): MappedColumn | undefined;
