import type { AssetResolver, ResolvedAsset } from '../render/index.js';
import { collectImageSources } from './assets.js';
import type { AssetStore } from './storage.js';

const MAX_ASSETS_PER_DOCUMENT = 200;
const ASSET_PREFIX = 'asset:';

export async function assetResolverFor(
  store: AssetStore,
  sources: readonly string[],
  maxAssets: number = MAX_ASSETS_PER_DOCUMENT,
): Promise<AssetResolver> {
  const ids = [
    ...new Set(
      sources
        .filter((source) => source.startsWith(ASSET_PREFIX))
        .map((source) => source.slice(ASSET_PREFIX.length)),
    ),
  ].slice(0, maxAssets);
  const loaded = new Map<string, ResolvedAsset>();
  for (const id of ids) {
    const result = await store.get(id);
    if (result.ok)
      loaded.set(id, { kind: 'bytes', mime: result.value.mime, bytes: result.value.bytes });
  }
  return {
    resolve(id) {
      return loaded.get(id);
    },
  };
}

export function resolverForDocument(store: AssetStore, rdt: unknown): Promise<AssetResolver> {
  return assetResolverFor(store, collectImageSources(rdt));
}
