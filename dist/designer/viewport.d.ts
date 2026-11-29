export declare const PX_PER_MM: number;
export interface ViewportMetrics {
    readonly originX: number;
    readonly originY: number;
    readonly scrollLeft: number;
    readonly scrollTop: number;
    readonly zoom: number;
    readonly width: number;
    readonly height: number;
}
export declare const EMPTY_METRICS: ViewportMetrics;
export declare function mmToView(mm: number, origin: number, scroll: number, zoom: number): number;
export declare function viewToMm(px: number, origin: number, scroll: number, zoom: number): number;
export declare function sameMetrics(a: ViewportMetrics, b: ViewportMetrics): boolean;
export declare function fitZoom(viewport: {
    readonly width: number;
    readonly height: number;
}, page: {
    readonly width: number;
    readonly height: number;
}, mode: 'width' | 'page', margin: number | {
    readonly x: number;
    readonly y: number;
}): number;
export declare function scrollForAnchor(mm: number, pointer: number, origin: number, zoom: number): number;
export declare function clampZoom(value: number): number;
