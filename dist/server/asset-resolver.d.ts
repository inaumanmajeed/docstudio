import type { AssetResolver } from '../render/index.js';
import type { AssetStore } from './storage.js';
export declare function assetResolverFor(store: AssetStore, sources: readonly string[], maxAssets?: number): Promise<AssetResolver>;
export declare function resolverForDocument(store: AssetStore, rdt: unknown): Promise<AssetResolver>;
