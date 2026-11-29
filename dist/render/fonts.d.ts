import { type Diagnostic } from '../core/index.js';
export type FontFormat = 'woff2' | 'woff' | 'truetype' | 'opentype';
export interface FontFace {
    readonly family: string;
    readonly weight?: number;
    readonly style?: 'normal' | 'italic';
    readonly format: FontFormat;
    readonly data: Uint8Array;
    readonly unicodeRange?: string;
}
export interface FontRegistry {
    register(face: FontFace): Diagnostic | undefined;
    faces(): readonly FontFace[];
}
export declare const MAX_FONT_BYTES: number;
export declare function createFontRegistry(): FontRegistry;
export declare function fontFaceCss(registry: FontRegistry | undefined, families: ReadonlySet<string>): string;
