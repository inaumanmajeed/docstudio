export interface FrameValue {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
    readonly rotate?: number;
}
export type Handle = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';
export declare const HANDLES: readonly Handle[];
export declare const FRAME_PRECISION = 0.1;
export declare const SNAP_TOLERANCE_MM = 1.5;
export declare const MIN_FRAME_MM = 1;
export declare const SNAP_TOLERANCE_PX = 6;
export declare function snapToleranceMm(pxPerMm: number, zoom: number): number;
export interface Guide {
    readonly axis: 'x' | 'y';
    readonly at: number;
}
export interface SnapResult {
    readonly frame: FrameValue;
    readonly guides: readonly Guide[];
}
export declare function roundMm(value: number): number;
export interface SnapTargets {
    readonly xs: readonly number[];
    readonly ys: readonly number[];
}
export declare function snapTargetsFor(container: {
    readonly w: number;
    readonly h: number;
}, others: readonly FrameValue[]): SnapTargets;
export declare function snapMove(frame: FrameValue, targets: SnapTargets, tolerance?: number): SnapResult;
export declare function moveFrame(start: FrameValue, dx: number, dy: number, targets: SnapTargets | undefined, snap: boolean, tolerance?: number): SnapResult;
export declare function resizeFrame(start: FrameValue, handle: Handle, dx: number, dy: number, targets: SnapTargets | undefined, snap: boolean, tolerance?: number): SnapResult;
export declare function rotateFrame(start: FrameValue, pointer: {
    readonly x: number;
    readonly y: number;
}, stepDegrees: number): FrameValue;
export declare function nudgeFrame(start: FrameValue, key: string, big: boolean): FrameValue | undefined;
export declare function clampFrame(frame: FrameValue, container: {
    readonly w: number;
    readonly h: number;
}, overshootMm: number): FrameValue;
