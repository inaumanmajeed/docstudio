import type { PageSize, Style } from '../template/types.js';
export interface EngineDefaults {
    readonly page: {
        readonly size: PageSize;
        readonly orientation: 'portrait' | 'landscape';
        readonly margins: number;
        readonly direction: 'ltr' | 'rtl';
        readonly mode: 'flow' | 'fixed';
    };
    readonly locale: string;
    readonly missingData: 'blank' | 'placeholder' | 'warn' | 'error';
    readonly style: Style;
}
export declare const ENGINE_DEFAULTS: EngineDefaults;
