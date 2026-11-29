export declare const START_LIMITS: {
    readonly min: 200;
    readonly max: 480;
};
export declare const END_LIMITS: {
    readonly min: 240;
    readonly max: 560;
};
export declare const MIN_CANVAS = 360;
export declare const NARROW_QUERY = "(max-width: 900px)";
export declare function panelDefaults(viewport: number): {
    readonly start: number;
    readonly end: number;
};
export declare function fitPanels(viewport: number, start: number, end: number, startOpen: boolean, endOpen: boolean): {
    readonly start: number;
    readonly end: number;
};
export declare function maxFor(viewport: number, otherWidth: number, otherOpen: boolean, limits: {
    readonly min: number;
    readonly max: number;
}): number;
