import type { Diagnostic } from '../core/index.js';
import type { AssetResolver } from './assets.js';
import type { FontRegistry } from './fonts.js';

export type RenderTarget = 'screen' | 'print' | 'pdf';

export interface RenderOptions {
  readonly target: RenderTarget;
  readonly title?: string;
  readonly lang?: string;
  readonly assets?: AssetResolver;
  readonly maxImageBytes?: number;
  readonly fonts?: FontRegistry;
}

export interface PdfLayout {
  readonly width: number;
  readonly height: number;
  readonly margins: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  };
  readonly headerTemplate: string | undefined;
  readonly footerTemplate: string | undefined;
  readonly headerHeight: number | undefined;
  readonly footerHeight: number | undefined;
  readonly fonts: readonly string[];
}

export interface RenderResult {
  readonly html: string;
  readonly diagnostics: readonly Diagnostic[];
  readonly pdf: PdfLayout | undefined;
}
