import { type CompileOptions, type Diagnostic } from './core/index.js';
import { type RenderOptions, type RenderTarget } from './render/index.js';
export interface RenderDocumentOptions {
    readonly target?: RenderTarget;
    readonly title?: string;
    readonly lang?: string;
    readonly assets?: RenderOptions['assets'];
    readonly maxImageBytes?: number;
    readonly fonts?: RenderOptions['fonts'];
    readonly compile?: Omit<CompileOptions, 'template' | 'data'>;
}
export interface RenderedDocument {
    readonly ok: boolean;
    readonly html: string;
    readonly diagnostics: readonly Diagnostic[];
}
export declare function renderDocument(template: unknown, data: unknown, options?: RenderDocumentOptions): RenderedDocument;
