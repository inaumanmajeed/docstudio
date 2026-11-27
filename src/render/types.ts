import type { Diagnostic } from '../core/index.js';

export type RenderTarget = 'screen' | 'print' | 'pdf';

export interface RenderOptions {
  readonly target: RenderTarget;
  readonly title?: string;
  readonly lang?: string;
}

export interface RenderResult {
  readonly html: string;
  readonly diagnostics: readonly Diagnostic[];
}
