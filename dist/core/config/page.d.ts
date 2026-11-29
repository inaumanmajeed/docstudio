import type { EffectivePage } from './types.js';
export interface PageDimensions {
    readonly width: number;
    readonly height: number;
}
export declare function resolvePageDimensions(page: Pick<EffectivePage, 'size' | 'orientation'>): PageDimensions;
