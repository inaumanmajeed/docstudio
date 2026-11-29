export interface RulerTick {
    readonly position: number;
    readonly level: 'major' | 'mid' | 'minor';
    readonly label: string | undefined;
}
export interface RulerSpec {
    readonly origin: number;
    readonly scroll: number;
    readonly zoom: number;
    readonly length: number;
}
export declare function majorStepMm(zoom: number): number;
export declare function formatMm(value: number): string;
export declare function rulerTicks(spec: RulerSpec): RulerTick[];
