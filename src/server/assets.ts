import type { AssetResolver, ResolvedAsset } from '../render/index.js';
import { fetchRemoteImage } from './network.js';
import type { NetworkAdapter } from './types.js';

const MAX_REMOTE_IMAGES = 50;
const REMOTE_TIMEOUT_MS = 10_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function collectImageSources(rdt: unknown): readonly string[] {
  const found = new Set<string>();
  if (!isRecord(rdt)) return [];
  const pending: unknown[] = [];
  const push = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach((item: unknown) => {
        pending.push(item);
      });
    }
  };
  push(rdt['body']);
  if (isRecord(rdt['header'])) push(rdt['header']['children']);
  if (isRecord(rdt['footer'])) push(rdt['footer']['children']);
  let visited = 0;
  for (let node = pending.pop(); node !== undefined && visited < 1_000_000; node = pending.pop()) {
    visited += 1;
    if (!isRecord(node)) continue;
    if (node['kind'] === 'image' && typeof node['src'] === 'string') found.add(node['src']);
    push(node['children']);
  }
  return [...found];
}

export async function prepareAssets(
  rdt: unknown,
  base: AssetResolver | undefined,
  network: NetworkAdapter,
  maxRemoteBytes: number,
): Promise<AssetResolver | undefined> {
  if (base === undefined) return undefined;
  const remote = new Map<string, ResolvedAsset>();
  const urls = collectImageSources(rdt)
    .filter((source) => source.startsWith('https://') && base.allowRemote?.(source) === true)
    .slice(0, MAX_REMOTE_IMAGES);
  for (const url of urls) {
    const image = await fetchRemoteImage(url, network, maxRemoteBytes, REMOTE_TIMEOUT_MS);
    if (image.ok) remote.set(url, { kind: 'bytes', mime: image.mime, bytes: image.bytes });
  }
  return {
    resolve: (id) => base.resolve(id),
    resolveUrl: (url) => remote.get(url),
    allowRemote: () => false,
  };
}
