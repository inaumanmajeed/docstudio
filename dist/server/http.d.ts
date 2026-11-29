import type { PdfService } from './types.js';
export interface HttpRequestLike {
    readonly method?: string | undefined;
    readonly headers: Readonly<Record<string, string | string[] | undefined>>;
    readonly socket: {
        destroy(): void;
    };
    on(event: 'data', listener: (chunk: Uint8Array) => void): unknown;
    on(event: 'end' | 'error', listener: () => void): unknown;
}
export interface HttpResponseLike {
    readonly headersSent: boolean;
    setHeader(name: string, value: string): unknown;
    writeHead(status: number, headers?: Record<string, string>): unknown;
    end(body?: string | Uint8Array): unknown;
    once(event: 'finish', listener: () => void): unknown;
}
export interface HttpServerLike {
    listen(port: number, host: string, listener?: () => void): unknown;
    close(listener?: () => void): unknown;
    address(): string | {
        readonly port: number;
    } | null;
}
export interface HandlerOptions {
    readonly maxBodyBytes?: number;
    readonly authorize?: (headers: Readonly<Record<string, string | string[] | undefined>>) => boolean;
}
export declare function readBytes(request: HttpRequestLike, maxBytes: number): Promise<Uint8Array | undefined>;
export declare function createPdfHandler(service: PdfService, options?: HandlerOptions): (request: HttpRequestLike, response: HttpResponseLike) => void;
export declare function createPdfHttpServer(service: PdfService, options?: HandlerOptions): HttpServerLike;
