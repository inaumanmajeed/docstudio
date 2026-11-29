import { type JsonObject, type JsonValue } from '../core/index.js';
export type ContainerRef = {
    readonly kind: 'body';
} | {
    readonly kind: 'header';
} | {
    readonly kind: 'footer';
} | {
    readonly kind: 'node';
    readonly id: string;
    readonly list: 'children' | 'empty';
} | {
    readonly kind: 'slot';
    readonly id: string;
    readonly name: string;
};
export interface NodeEntry {
    readonly id: string;
    readonly type: string;
    readonly pointer: string;
    readonly listPointer: string;
    readonly index: number;
    readonly container: ContainerRef;
    readonly depth: number;
    readonly node: JsonObject;
}
export interface NodeIndex {
    readonly entries: ReadonlyMap<string, NodeEntry>;
    readonly truncated: boolean;
    readonly duplicates: readonly string[];
}
export declare const MAX_INDEXED_NODES = 200000;
export declare function isJsonObject(value: JsonValue | undefined): value is JsonObject;
export declare function buildIndex(doc: JsonValue): NodeIndex;
export declare function containerPointer(index: NodeIndex, container: ContainerRef): string | undefined;
export declare function isDescendantOrSelf(index: NodeIndex, ancestorId: string, id: string): boolean;
export declare function mapRdtId(rdtId: string, index: NodeIndex, prefix?: string): string | undefined;
export declare function entryForPointer(index: NodeIndex, pointer: string): NodeEntry | undefined;
export declare function ancestorIds(index: NodeIndex, id: string): string[];
export declare function parentOf(index: NodeIndex, id: string): NodeEntry | undefined;
