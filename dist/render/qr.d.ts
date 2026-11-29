export interface QrSymbol {
    readonly version: number;
    readonly size: number;
    readonly mask: number;
    readonly modules: readonly (readonly boolean[])[];
    readonly functions: readonly (readonly boolean[])[];
}
export interface QrVersionSpec {
    readonly version: number;
    readonly rawCodewords: number;
    readonly ecPerBlock: number;
    readonly blocks: number;
    readonly alignment: readonly number[];
}
export declare const QR_VERSIONS: readonly QrVersionSpec[];
export declare const QR_MAX_BYTES = 213;
export declare function gfMultiply(a: number, b: number): number;
export declare function reedSolomonRemainder(data: readonly number[], degree: number): number[];
export declare function encodeQr(text: string): QrSymbol | undefined;
export declare function qrSvg(symbol: QrSymbol, label: string): string;
