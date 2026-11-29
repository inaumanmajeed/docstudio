import type { ContainerRef, NodeIndex } from './model.js';
export interface InsertTarget {
    readonly container: ContainerRef;
    readonly index: number | undefined;
}
export declare function insertTarget(index: NodeIndex, selectedId: string | undefined): InsertTarget;
