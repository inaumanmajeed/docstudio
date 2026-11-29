import type { ContainerRef, NodeIndex } from './model.js';
export interface Box {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
}
export interface Point {
    readonly x: number;
    readonly y: number;
}
export interface GeoItem {
    readonly id: string;
    readonly box: Box;
}
export interface Geometry {
    readonly items: readonly GeoItem[];
    readonly regions: {
        readonly header?: Box;
        readonly body?: Box;
        readonly footer?: Box;
    };
}
export type Dragged = {
    readonly kind: 'new';
    readonly type: string;
} | {
    readonly kind: 'move';
    readonly id: string;
};
export type DropTarget = {
    readonly ok: true;
    readonly container: ContainerRef;
    readonly index: number;
    readonly indicator: Box;
    readonly fixedAt: Point | undefined;
} | {
    readonly ok: false;
    readonly reason: string;
};
export declare function contains(box: Box, point: Point): boolean;
export declare function insertionIndex(children: readonly Box[], point: Point): number;
export declare function resolveDrop(geometry: Geometry, index: NodeIndex, point: Point, dragged: Dragged): DropTarget;
export declare function moveCommandIndex(index: NodeIndex, id: string, container: ContainerRef, position: number): number;
