import type { Diagnostic, KindMargins, PageKind } from '../core/index.js';
import type { AssetResolver } from './assets.js';
import type { FontRegistry } from './fonts.js';
import type { IconRegistry } from './icons.js';

export type RenderTarget = 'screen' | 'print' | 'pdf';

export interface PreviewPage {
  readonly number: number;
  readonly total: number;
}

export interface RenderOptions {
  readonly target: RenderTarget;
  readonly title?: string;
  readonly lang?: string;
  readonly assets?: AssetResolver;
  readonly maxImageBytes?: number;
  readonly icons?: IconRegistry;
  readonly fonts?: FontRegistry;
  readonly previewPage?: PreviewPage;
  readonly measuredRegionHeights?: ReadonlyMap<string, number>;
  readonly regionMargins?: Readonly<Record<PageKind, KindMargins>>;
}

export interface PdfFurnitureRegion {
  readonly id: string | undefined;
  readonly slot: 'header' | 'subheader' | 'footer';
  readonly show: string;
  readonly height: number | 'auto';
  readonly gap: number;
  readonly style: string;
  readonly html: string;
}

export interface PdfFurnitureLayout {
  readonly regions: readonly PdfFurnitureRegion[];
  readonly autoRegionIds: readonly string[];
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
  readonly furniture: PdfFurnitureLayout | undefined;
}

export interface RenderResult {
  readonly html: string;
  readonly diagnostics: readonly Diagnostic[];
  readonly pdf: PdfLayout | undefined;
}
