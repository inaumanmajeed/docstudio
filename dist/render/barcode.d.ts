export type BarcodeFormat = 'code128' | 'code39' | 'ean13';
export declare const CODE128_PATTERNS: readonly string[];
export declare const CODE128_STOP = "2331112";
export declare const CODE39_PATTERNS: Readonly<Record<string, string>>;
export declare const BARCODE_MAX_LENGTH = 80;
export interface Bars {
    readonly modules: number;
    readonly runs: readonly number[];
}
export declare function code128Bars(value: string): Bars | undefined;
export declare function code39Bars(value: string): Bars | undefined;
export declare function ean13Check(digits: string): number;
export declare function ean13Bars(value: string): Bars | undefined;
export declare function barcodeBars(format: BarcodeFormat, value: string): Bars | undefined;
export declare function barcodeSvg(bars: Bars, label: string, startsWithBar?: boolean): string;
