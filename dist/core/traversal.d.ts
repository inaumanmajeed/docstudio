export interface ArrayFrame {
    readonly kind: 'array';
    readonly items: readonly unknown[];
    index: number;
}
export interface ObjectFrame {
    readonly kind: 'object';
    readonly source: Record<string, unknown>;
    readonly keys: readonly string[];
    index: number;
}
export type Frame = ArrayFrame | ObjectFrame;
export declare function pointerOf(stack: readonly Frame[]): string;
