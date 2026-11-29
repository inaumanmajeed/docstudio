import type { NetworkAdapter } from './types.js';
export type RemoteImage = {
    readonly ok: true;
    readonly mime: string;
    readonly bytes: Uint8Array;
} | {
    readonly ok: false;
    readonly reason: string;
};
export declare function fetchRemoteImage(url: string, network: NetworkAdapter, maxBytes: number, timeoutMs: number): Promise<RemoteImage>;
