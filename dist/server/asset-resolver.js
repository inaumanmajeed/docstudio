import { collectImageSources } from './assets.js';
const MAX_ASSETS_PER_DOCUMENT = 200;
const ASSET_PREFIX = 'asset:';
export async function assetResolverFor(store, sources, maxAssets = MAX_ASSETS_PER_DOCUMENT) {
    const ids = [
        ...new Set(sources
            .filter((source) => source.startsWith(ASSET_PREFIX))
            .map((source) => source.slice(ASSET_PREFIX.length))),
    ].slice(0, maxAssets);
    const loaded = new Map();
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
export function resolverForDocument(store, rdt) {
    return assetResolverFor(store, collectImageSources(rdt));
}
