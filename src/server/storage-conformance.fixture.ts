import { describe, expect, it } from 'vitest';
import { hashValue, type JsonValue } from '../core/index.js';
import type { Storage, StorageLimits, StorageResult } from './storage.js';

export interface ConformanceSetup {
  readonly storage: Storage;
  readonly reopen?: () => Promise<Storage>;
  readonly cleanup: () => Promise<void>;
}

export type ConformanceFactory = (limits?: Partial<StorageLimits>) => Promise<ConformanceSetup>;

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const BAD_IDS = [
  '',
  '../x',
  'a/b',
  '.hidden',
  '-lead',
  'a b',
  'x'.repeat(129),
  '..',
  'a\\b',
  'a\u0000b',
];

function value<T>(result: StorageResult<T>): T {
  if (!result.ok) throw new Error(`${result.code}: ${result.message}`);
  return result.value;
}

function code<T>(result: StorageResult<T>): string {
  return result.ok ? 'OK' : result.code;
}

async function using<T>(
  factory: ConformanceFactory,
  limits: Partial<StorageLimits> | undefined,
  body: (setup: ConformanceSetup) => Promise<T>,
): Promise<T> {
  const setup = await factory(limits);
  try {
    return await body(setup);
  } finally {
    await setup.cleanup();
  }
}

const DOC: JsonValue = {
  schemaVersion: '1.0.0',
  body: [{ id: 't', type: 'text', content: ['x'] }],
};

export function describeStorageConformance(name: string, factory: ConformanceFactory): void {
  describe(`${name} templates`, () => {
    it('creates, reads and updates with revisions', async () => {
      await using(factory, undefined, async ({ storage }) => {
        const created = value(await storage.templates.save('invoice', DOC, 0));
        expect(created.revision).toBe(1);
        expect(value(await storage.templates.get('invoice')).template).toEqual(DOC);
        const next: JsonValue = { schemaVersion: '1.0.0', name: 'Invoice', body: [] };
        const updated = value(await storage.templates.save('invoice', next, 1));
        expect(updated.revision).toBe(2);
        expect(value(await storage.templates.get('invoice')).template).toEqual(next);
        const listed = value(await storage.templates.list());
        expect(listed.map((entry) => [entry.id, entry.revision])).toEqual([['invoice', 2]]);
      });
    });

    it('refuses a stale revision and a second create', async () => {
      await using(factory, undefined, async ({ storage }) => {
        value(await storage.templates.save('a', DOC, 0));
        expect(code(await storage.templates.save('a', DOC, 0))).toBe('CONFLICT');
        expect(code(await storage.templates.save('a', DOC, 5))).toBe('CONFLICT');
        expect(code(await storage.templates.save('missing', DOC, 3))).toBe('CONFLICT');
        expect(code(await storage.templates.save('a', DOC, Number.NaN))).toBe('CONFLICT');
        expect(value(await storage.templates.get('a')).revision).toBe(1);
      });
    });

    it('lists in a stable order and deletes', async () => {
      await using(factory, undefined, async ({ storage }) => {
        for (const id of ['b', 'a', 'c']) value(await storage.templates.save(id, DOC, 0));
        expect(value(await storage.templates.list()).map((entry) => entry.id)).toEqual([
          'a',
          'b',
          'c',
        ]);
        value(await storage.templates.delete('b'));
        expect(code(await storage.templates.get('b'))).toBe('NOT_FOUND');
        expect(code(await storage.templates.delete('b'))).toBe('NOT_FOUND');
        expect(value(await storage.templates.list()).map((entry) => entry.id)).toEqual(['a', 'c']);
      });
    });

    it('refuses invalid identifiers everywhere', async () => {
      await using(factory, undefined, async ({ storage }) => {
        for (const id of BAD_IDS) {
          expect(code(await storage.templates.get(id)), id).toBe('INVALID_ID');
          expect(code(await storage.templates.save(id, DOC, 0)), id).toBe('INVALID_ID');
          expect(code(await storage.templates.delete(id)), id).toBe('INVALID_ID');
        }
        expect(value(await storage.templates.list())).toEqual([]);
      });
    });

    it('refuses values that are not JSON or are too large and keeps the old value', async () => {
      await using(factory, { maxTemplateBytes: 200 }, async ({ storage }) => {
        value(await storage.templates.save('a', DOC, 0));
        expect(code(await storage.templates.save('a', Number.NaN, 1))).toBe('INVALID_VALUE');
        const big: JsonValue = { text: 'x'.repeat(500) };
        expect(code(await storage.templates.save('a', big, 1))).toBe('TOO_LARGE');
        expect(value(await storage.templates.get('a')).template).toEqual(DOC);
      });
    });

    it('returns independent copies', async () => {
      await using(factory, undefined, async ({ storage }) => {
        const input: { schemaVersion: string; body: string[] } = {
          schemaVersion: '1.0.0',
          body: [],
        };
        value(await storage.templates.save('a', input, 0));
        input.body.push('changed');
        const first = value(await storage.templates.get('a'));
        if (typeof first.template === 'object' && first.template !== null)
          Reflect.set(first.template, 'body', ['mutated']);
        expect(value(await storage.templates.get('a')).template).toEqual({
          schemaVersion: '1.0.0',
          body: [],
        });
      });
    });

    it('enforces the item limit', async () => {
      await using(factory, { maxItems: 2 }, async ({ storage }) => {
        value(await storage.templates.save('a', DOC, 0));
        value(await storage.templates.save('b', DOC, 0));
        expect(code(await storage.templates.save('c', DOC, 0))).toBe('LIMIT_EXCEEDED');
        value(await storage.templates.save('a', DOC, 1));
      });
    });

    it('keeps data when reopened', async () => {
      await using(factory, undefined, async ({ storage, reopen }) => {
        value(await storage.templates.save('a', DOC, 0));
        if (reopen === undefined) return;
        const again = await reopen();
        expect(value(await again.templates.get('a')).template).toEqual(DOC);
        expect(value(await again.templates.save('a', DOC, 1)).revision).toBe(2);
      });
    });
  });

  describe(`${name} components`, () => {
    const request = (version: string, notes = 'n') => ({
      name: 'card',
      version,
      template: DOC,
      notes,
      publishedAt: 't',
    });

    it('publishes immutable versions with a hash and refuses a republish', async () => {
      await using(factory, undefined, async ({ storage }) => {
        const first = value(await storage.components.publish(request('1.0.0', 'first')));
        const expected = hashValue(DOC);
        expect(expected.ok && first.hash === expected.hash).toBe(true);
        expect(code(await storage.components.publish(request('1.0.0', 'other')))).toBe(
          'ALREADY_EXISTS',
        );
        const stored = value(await storage.components.get('card', '1.0.0'));
        expect(stored.notes).toBe('first');
        expect(stored.template).toEqual(DOC);
      });
    });

    it('lists versions in numeric order', async () => {
      await using(factory, undefined, async ({ storage }) => {
        for (const version of ['1.10.0', '1.2.0', '1.2.10'])
          value(await storage.components.publish(request(version)));
        const listed = value(await storage.components.list());
        expect(listed.map((entry) => [entry.name, entry.versions.map((v) => v.version)])).toEqual([
          ['card', ['1.2.0', '1.2.10', '1.10.0']],
        ]);
      });
    });

    it('refuses bad names, versions, notes and templates', async () => {
      await using(factory, undefined, async ({ storage }) => {
        expect(code(await storage.components.publish({ ...request('1.0.0'), name: '../x' }))).toBe(
          'INVALID_ID',
        );
        expect(code(await storage.components.publish({ ...request('1.0.0'), name: '1bad' }))).toBe(
          'INVALID_ID',
        );
        expect(code(await storage.components.publish(request('v1')))).toBe('INVALID_ID');
        expect(code(await storage.components.publish(request('1.0.0', 'x'.repeat(1001))))).toBe(
          'INVALID_VALUE',
        );
        expect(code(await storage.components.get('card', '../1'))).toBe('INVALID_ID');
        expect(code(await storage.components.get('card', '9.9.9'))).toBe('NOT_FOUND');
        expect(value(await storage.components.list())).toEqual([]);
      });
    });

    it('returns independent copies of published templates', async () => {
      await using(factory, undefined, async ({ storage }) => {
        value(await storage.components.publish(request('1.0.0')));
        const first = value(await storage.components.get('card', '1.0.0'));
        if (typeof first.template === 'object' && first.template !== null)
          Reflect.set(first.template, 'body', []);
        expect(value(await storage.components.get('card', '1.0.0')).template).toEqual(DOC);
      });
    });

    it('keeps published versions when reopened', async () => {
      await using(factory, undefined, async ({ storage, reopen }) => {
        value(await storage.components.publish(request('1.0.0', 'kept')));
        if (reopen === undefined) return;
        const again = await reopen();
        expect(value(await again.components.get('card', '1.0.0')).notes).toBe('kept');
        expect(code(await again.components.publish(request('1.0.0')))).toBe('ALREADY_EXISTS');
      });
    });
  });

  describe(`${name} assets`, () => {
    it('stores exactly the bytes and media type', async () => {
      await using(factory, undefined, async ({ storage }) => {
        const summary = value(
          await storage.assets.put('logo.png', { mime: 'image/png', bytes: PNG }),
        );
        expect(summary).toEqual({ id: 'logo.png', mime: 'image/png', size: PNG.length });
        const got = value(await storage.assets.get('logo.png'));
        expect(got.mime).toBe('image/png');
        expect(Array.from(got.bytes)).toEqual(Array.from(PNG));
        expect(value(await storage.assets.list())).toEqual([summary]);
      });
    });

    it('refuses unsupported types, mismatching content, empty and oversized assets', async () => {
      await using(factory, { maxAssetBytes: 20 }, async ({ storage }) => {
        expect(code(await storage.assets.put('a', { mime: 'text/html', bytes: PNG }))).toBe(
          'INVALID_VALUE',
        );
        expect(code(await storage.assets.put('a', { mime: 'image/jpeg', bytes: PNG }))).toBe(
          'INVALID_VALUE',
        );
        expect(
          code(await storage.assets.put('a', { mime: 'image/png', bytes: new Uint8Array() })),
        ).toBe('INVALID_VALUE');
        const big = new Uint8Array(40);
        big.set(PNG);
        expect(code(await storage.assets.put('a', { mime: 'image/png', bytes: big }))).toBe(
          'TOO_LARGE',
        );
        for (const id of BAD_IDS)
          expect(code(await storage.assets.put(id, { mime: 'image/png', bytes: PNG })), id).toBe(
            'INVALID_ID',
          );
        expect(value(await storage.assets.list())).toEqual([]);
      });
    });

    it('replaces, deletes and isolates returned bytes', async () => {
      await using(factory, undefined, async ({ storage }) => {
        value(await storage.assets.put('a', { mime: 'image/png', bytes: PNG }));
        const first = value(await storage.assets.get('a'));
        first.bytes.fill(0);
        expect(Array.from(value(await storage.assets.get('a')).bytes)).toEqual(Array.from(PNG));
        const other = new Uint8Array([0xff, 0xd8, 0xff, 1, 2]);
        value(await storage.assets.put('a', { mime: 'image/jpeg', bytes: other }));
        expect(value(await storage.assets.get('a')).mime).toBe('image/jpeg');
        value(await storage.assets.delete('a'));
        expect(code(await storage.assets.get('a'))).toBe('NOT_FOUND');
        expect(code(await storage.assets.delete('a'))).toBe('NOT_FOUND');
      });
    });

    it('keeps assets when reopened', async () => {
      await using(factory, undefined, async ({ storage, reopen }) => {
        value(await storage.assets.put('a', { mime: 'image/png', bytes: PNG }));
        if (reopen === undefined) return;
        const again = await reopen();
        expect(Array.from(value(await again.assets.get('a')).bytes)).toEqual(Array.from(PNG));
      });
    });
  });
}
