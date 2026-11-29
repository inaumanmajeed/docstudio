import type { Diagnostic } from '../core/index.js';
import type { AssetResolver, FontRegistry } from '../render/index.js';
export interface RequestLike {
    url(): string;
}
export interface RouteLike {
    request(): RequestLike;
    fulfill(options: {
        status: number;
        contentType: string;
        headers: Record<string, string>;
        body: string;
    }): Promise<void>;
    abort(): Promise<void>;
}
export interface PdfOptionsLike {
    preferCSSPageSize: boolean;
    printBackground: boolean;
    displayHeaderFooter: boolean;
    tagged: boolean;
    headerTemplate: string;
    footerTemplate: string;
}
export interface PageLike {
    goto(url: string, options: {
        waitUntil: 'load';
        timeout: number;
    }): Promise<unknown>;
    evaluate(expression: string): Promise<unknown>;
    pdf(options: PdfOptionsLike): Promise<Uint8Array>;
    on(event: 'crash', handler: () => void): unknown;
    close(): Promise<void>;
}
export interface ContextOptionsLike {
    acceptDownloads: boolean;
    serviceWorkers: 'block';
    viewport: {
        width: number;
        height: number;
    };
}
export interface ContextLike {
    route(url: string, handler: (route: RouteLike) => unknown): Promise<unknown>;
    newPage(): Promise<PageLike>;
    close(): Promise<void>;
}
export interface BrowserLike {
    newContext(options: ContextOptionsLike): Promise<ContextLike>;
    close(): Promise<void>;
    isConnected(): boolean;
}
export interface ServiceLimits {
    readonly concurrency: number;
    readonly queueSize: number;
    readonly jobTimeoutMs: number;
    readonly maxRequestChars: number;
    readonly maxPdfBytes: number;
    readonly recycleAfterJobs: number;
    readonly maxRemoteImageBytes: number;
}
export interface PdfFeatures {
    readonly tagged: boolean;
}
export interface JobLog {
    readonly id: number;
    readonly status: number;
    readonly ms: number;
    readonly bytes: number;
    readonly pages: number;
}
export interface PdfServiceOptions {
    readonly launchBrowser: () => Promise<BrowserLike>;
    readonly assets?: AssetResolver;
    readonly fonts?: FontRegistry;
    readonly limits?: Partial<ServiceLimits>;
    readonly features?: Partial<PdfFeatures>;
    readonly network?: NetworkAdapter;
    readonly log?: (entry: JobLog) => void;
}
export type ServiceResult = {
    readonly ok: true;
    readonly pdf: Uint8Array;
    readonly pages: number;
} | {
    readonly ok: false;
    readonly status: number;
    readonly diagnostics: readonly Diagnostic[];
};
export interface ServiceStats {
    readonly running: number;
    readonly queued: number;
    readonly launches: number;
    readonly completed: number;
}
export interface PdfService {
    render(request: unknown, assets?: AssetResolver): Promise<ServiceResult>;
    stats(): ServiceStats;
    close(): Promise<void>;
}
export interface RemoteResponse {
    readonly status: number;
    readonly contentType: string;
    readonly body: Uint8Array;
}
export interface NetworkAdapter {
    lookup(hostname: string): Promise<readonly string[]>;
    get(request: {
        readonly address: string;
        readonly hostname: string;
        readonly port: number;
        readonly path: string;
        readonly timeoutMs: number;
        readonly maxBytes: number;
    }): Promise<RemoteResponse>;
}
