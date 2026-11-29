import type { Box, Geometry } from './geometry.js';
import { type NodeIndex } from './model.js';
export interface Measured {
    readonly geometry: Geometry;
    readonly all: ReadonlyMap<string, readonly Box[]>;
    readonly size: {
        readonly w: number;
        readonly h: number;
    };
}
export declare function scrollSize(doc: Document): {
    readonly w: number;
    readonly h: number;
} | undefined;
export declare function measureDocument(doc: Document, index: NodeIndex, prefix?: string): Measured;
export interface ColumnBoxes {
    readonly header: Box;
    readonly band: Box;
}
export declare function columnBoxesOf(doc: Document, tableId: string, position: number): ColumnBoxes | undefined;
export declare function cellPositionAt(target: EventTarget | null): number | undefined;
export declare function elementIdAt(target: EventTarget | null, index: NodeIndex, prefix?: string): string | undefined;
