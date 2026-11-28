import { describe, expect, it } from 'vitest';
import { assetResolverFor, resolverForDocument } from './asset-resolver.js';
import { createMemoryStorage } from './memory-storage.js';
import { describeStorageConformance } from './storage-conformance.fixture.js';

describeStorageConformance('memory storage', (limits) => {
  const storage = createMemoryStorage(limits === undefined ? {} : { limits });
  return Promise.resolve({
    storage,
    cleanup: () => Promise.resolve(),
  });
});

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9]);

describe('asset resolver bridge', () => {
  it('returns exactly the stored bytes and media type and nothing for unknown ids', async () => {
    const storage = createMemoryStorage();
    await storage.assets.put('logo', { mime: 'image/png', bytes: PNG });
    const resolver = await assetResolverFor(storage.assets, [
      'asset:logo',
      'asset:missing',
      'https://x/y.png',
    ]);
    const found = resolver.resolve('logo');
    expect(found).toMatchObject({ kind: 'bytes', mime: 'image/png' });
    if (found?.kind === 'bytes') expect(Array.from(found.bytes)).toEqual(Array.from(PNG));
    expect(resolver.resolve('missing')).toBeUndefined();
    expect(resolver.resolve('other')).toBeUndefined();
  });

  it('collects the sources of a document and bounds how many assets it loads', async () => {
    const storage = createMemoryStorage();
    for (const id of ['a', 'b', 'c'])
      await storage.assets.put(id, { mime: 'image/png', bytes: PNG });
    const rdt = {
      rdtVersion: '1',
      body: [
        { kind: 'image', id: 'i1', src: 'asset:a' },
        { kind: 'image', id: 'i2', src: 'asset:b' },
      ],
    };
    const resolver = await resolverForDocument(storage.assets, rdt);
    expect(resolver.resolve('a')).toBeDefined();
    expect(resolver.resolve('b')).toBeDefined();
    expect(resolver.resolve('c')).toBeUndefined();
    const limited = await assetResolverFor(storage.assets, ['asset:a', 'asset:b', 'asset:c'], 2);
    expect(limited.resolve('c')).toBeUndefined();
    expect(limited.resolve('b')).toBeDefined();
  });
});
