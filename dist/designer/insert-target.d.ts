import type { ContainerRef, NodeIndex } from './model.js';
export interface InsertTarget {
    readonly container: ContainerRef;
    readonly index: number | undefined;
}
export declare function insertTarget(index: NodeIndex, selectedId: string | undefined): InsertTarget;
export type Region = 'header' | 'body' | 'footer';
export declare function resolveInsertTarget(index: NodeIndex, selection: readonly string[], region: Region | undefined): InsertTarget;
