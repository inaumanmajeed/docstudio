import { type JsonValue } from '../core/index.js';
export interface CatalogEntry {
    readonly id: string;
    readonly kind: 'template' | 'component';
    readonly ref?: string;
    readonly template: JsonValue;
}
export interface Catalog {
    entries(): Iterable<CatalogEntry>;
}
export interface Dependent {
    readonly id: string;
    readonly kind: 'template' | 'component';
    readonly direct: boolean;
    readonly via: readonly string[];
}
export declare function referencesOf(template: JsonValue): readonly string[];
export declare function findDependents(catalog: Catalog, ref: string): readonly Dependent[];
export interface RewriteResult {
    readonly document: JsonValue;
    readonly changed: number;
}
export declare function rewriteReferences(document: JsonValue, match: (ref: string) => string | undefined): RewriteResult;
export declare function repin(document: JsonValue, from: string, to: string): RewriteResult;
export declare function repinAll(document: JsonValue, name: string, to: string): RewriteResult;
export declare function uniqueAlias(imports: readonly JsonValue[], name: string): string;
export declare function addImport(document: JsonValue, ref: string): RewriteResult;
