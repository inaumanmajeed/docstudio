import type { ResolvedStyle } from '../core/index.js';
export interface StyleCss {
    readonly declarations: string;
    readonly rejected: readonly string[];
}
export declare function styleCss(style: ResolvedStyle): StyleCss;
