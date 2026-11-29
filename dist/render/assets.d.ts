export type ResolvedAsset = {
    readonly kind: 'bytes';
    readonly mime: string;
    readonly bytes: Uint8Array;
} | {
    readonly kind: 'url';
    readonly url: string;
};
export interface AssetResolver {
    resolve(id: string): ResolvedAsset | undefined;
    resolveUrl?(url: string): ResolvedAsset | undefined;
    allowRemote?(url: string): boolean;
}
export declare const DEFAULT_MAX_IMAGE_BYTES: number;
export declare function base64(bytes: Uint8Array): string;
export declare function matchesMime(mime: string, bytes: Uint8Array): boolean;
export type ImageSource = {
    readonly ok: true;
    readonly src: string;
} | {
    readonly ok: false;
    readonly code: 'ASSET_NOT_FOUND' | 'ASSET_REJECTED';
    readonly message: string;
};
export declare function imageSource(reference: string, resolver: AssetResolver | undefined, maxBytes: number): ImageSource;
