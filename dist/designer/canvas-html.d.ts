import { type Diagnostic, type ComponentStore, type FormatterRegistry, type JsonValue, type Limits, type MigrationRegistry, type Registry, type Template } from '../core/index.js';
import { type RenderTarget } from '../render/index.js';
export interface CanvasInput {
    readonly template: Template | undefined;
    readonly data: unknown;
    readonly target: RenderTarget;
    readonly registry?: Registry;
    readonly formatters?: FormatterRegistry;
    readonly limits?: Limits;
    readonly components?: ComponentStore;
    readonly migrations?: MigrationRegistry;
    readonly sampleProps?: JsonValue;
    readonly componentDocument?: JsonValue;
    readonly lang?: string;
}
export interface CanvasOutput {
    readonly html: string;
    readonly ok: boolean;
    readonly diagnostics: readonly Diagnostic[];
}
export declare const PREVIEW_INSTANCE = "preview";
export declare const PREVIEW_NAME = "previewComponent";
export declare const PREVIEW_VERSION = "1.0.0";
export declare function buildCanvasHtml(input: CanvasInput): CanvasOutput;
export declare const FRAME_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; font-src data:";
