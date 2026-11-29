import type { AssetResolver } from '../render/index.js';
import type { NetworkAdapter } from './types.js';
export declare function collectImageSources(rdt: unknown): readonly string[];
export declare function prepareAssets(rdt: unknown, base: AssetResolver | undefined, network: NetworkAdapter, maxRemoteBytes: number): Promise<AssetResolver | undefined>;
