import { type HttpRequestLike, type HttpResponseLike } from './http.js';
import type { Storage } from './storage.js';
import type { PdfService } from './types.js';
export interface HostRequestLike extends HttpRequestLike {
    readonly url?: string | undefined;
}
export interface HostLimits {
    readonly maxJsonBytes: number;
    readonly maxAssetBytes: number;
    readonly maxComponentDepth: number;
    readonly maxComponents: number;
}
export declare const DEFAULT_HOST_LIMITS: HostLimits;
export interface HostOptions {
    readonly storage: Storage;
    readonly pdf: PdfService;
    readonly authorize?: (request: HostRequestLike) => boolean | Promise<boolean>;
    readonly ready?: () => boolean | Promise<boolean>;
    readonly limits?: Partial<HostLimits>;
}
export type HostHandler = (request: HostRequestLike, response: HttpResponseLike) => void;
export declare function createHostHandler(options: HostOptions): HostHandler;
