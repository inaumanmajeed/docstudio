import type { Diagnostic } from '../core/index.js';
import type { AssetResolver } from './assets.js';

export type RenderTarget = 'screen' | 'print' | 'pdf';

export interface RenderOptions {
  readonly target: RenderTarget;
  readonly title?: string;
  readonly lang?: string;
  readonly assets?: AssetResolver;
  readonly maxImageBytes?: number;
}

export interface RenderResult {
  readonly html: string;
  readonly diagnostics: readonly Diagnostic[];
}
