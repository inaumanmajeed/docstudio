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

export const ENGINE_DEFAULTS: EngineDefaults = Object.freeze({
  page: Object.freeze({
    size: 'A4',
    orientation: 'portrait',
    margins: 15,
    direction: 'ltr',
    mode: 'flow',
  }),
  locale: 'en',
  missingData: 'placeholder',
  style: Object.freeze({
    fontFamily: 'Noto Sans',
    fontSize: 10,
    lineHeight: 1.4,
    color: '#000000',
    textAlign: 'start',
    fontWeight: 'normal',
    fontStyle: 'normal',
  }),
});
