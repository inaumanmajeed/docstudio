import type { Diagnostic } from '../core/index.js';
export interface PdfJobOptions {
    readonly title?: string;
    readonly lang?: string;
    readonly timeoutMs?: number;
}
export interface PdfRequest {
    readonly rdt: unknown;
    readonly options?: PdfJobOptions;
}
export interface FetchInit {
    readonly method: 'POST';
    readonly headers: Readonly<Record<string, string>>;
    readonly body: string;
    readonly signal?: unknown;
}
export interface ResponseLike {
    readonly ok: boolean;
    readonly status: number;
    readonly headers: {
        get(name: string): string | null;
    };
    arrayBuffer(): Promise<ArrayBuffer>;
    text(): Promise<string>;
}
export type FetchLike = (url: string, init: FetchInit) => Promise<ResponseLike>;
export interface PdfClientOptions {
    readonly endpoint: string;
    readonly fetch?: FetchLike;
    readonly headers?: Readonly<Record<string, string>>;
    readonly timeoutMs?: number;
    readonly maxRequestChars?: number;
    readonly maxResponseBytes?: number;
}
export type PdfResult = {
    readonly ok: true;
    readonly pdf: Uint8Array;
    readonly pages: number | undefined;
} | {
    readonly ok: false;
    readonly status: number | undefined;
    readonly diagnostics: readonly Diagnostic[];
};
export interface PdfClient {
    render(request: unknown): Promise<PdfResult>;
}
export interface RequestValidation {
    readonly request: PdfRequest | undefined;
    readonly diagnostics: readonly Diagnostic[];
}
