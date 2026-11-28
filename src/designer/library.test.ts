import { describe, expect, it } from 'vitest';
import {
  cloneJson,
  createDefaultRegistry,
  extractDependencies,
  parseVersion,
  validateTemplate,
  type JsonValue,
} from '../core/index.js';
import {
  bumpVersion,
  createMemoryLibrary,
  latestVersion,
  libraryStore,
  sortVersions,
  type ComponentLibrary,
} from './library.js';
import { executePublish, planPublish } from './publish-plan.js';
import {
  addImport,
  findDependents,
  referencesOf,
  repin,
  repinAll,
  rewriteReferences,
  uniqueAlias,
  type Catalog,
  type CatalogEntry,
} from './references.js';

const CARD: JsonValue = {
  schemaVersion: '1.0.0',
  body: [
    { id: 'title', type: 'text', content: [{ path: '$props.title' }] },
    { id: 'main', type: 'slot', slot: 'main' },
  ],
};

function host(...refs: string[]): JsonValue {
  return {
    schemaVersion: '1.0.0',
    imports: refs.map((ref, index) => ({ alias: `c${String(index)}`, ref })),
    body: refs.map((ref, index) => ({ id: `i${String(index)}`, type: 'component', ref })),
  };
}

function publish(
  library: ComponentLibrary,
  name: string,
  template: JsonValue,
  bump: 'major' | 'minor' | 'patch' = 'minor',
): string {
  const planned = planPublish({ library, name, template, bump, notes: 'n' });
  if (!planned.ok) throw new Error(planned.reason);
  const result = executePublish(library, planned.plan, template, '2026-01-01T00:00:00Z');
  if (!result.ok) throw new Error(result.reason);
  return planned.plan.version;
}

describe('versions', () => {
  it('bumps and sorts versions and agrees with the core parser', () => {
    expect(bumpVersion(undefined, 'patch')).toBe('1.0.0');
    expect(bumpVersion('1.2.3', 'patch')).toBe('1.2.4');
    expect(bumpVersion('1.2.3', 'minor')).toBe('1.3.0');
    expect(bumpVersion('1.2.3', 'major')).toBe('2.0.0');
    expect(sortVersions(['1.10.0', '1.2.0', '1.2.10', 'bad'])).toEqual([
      '1.2.0',
      '1.2.10',
      '1.10.0',
    ]);
    for (const text of ['1.0.0', '12.34.56', '0.0.1'])
      expect(parseVersion(bumpVersion(text, 'minor'))).toBeDefined();
  });
});

describe('memory library', () => {
  it('stores frozen copies and never changes or removes a published version', () => {
    const library = createMemoryLibrary();
    const template: JsonValue = cloneJson(CARD);
    const first = library.publish({
      name: 'card',
      version: '1.0.0',
      template,
      notes: 'a',
      publishedAt: 't',
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    if (typeof template === 'object' && template !== null) Reflect.set(template, 'body', []);
    expect(JSON.stringify(first.published.template)).toContain('title');
    expect(Object.isFrozen(first.published)).toBe(true);
    expect(Object.isFrozen(first.published.template)).toBe(true);
    const again = library.publish({
      name: 'card',
      version: '1.0.0',
      template: CARD,
      notes: 'b',
      publishedAt: 't2',
    });
    expect(again).toEqual({ ok: false, reason: 'card@1.0.0 is already published' });
    expect(library.get('card', '1.0.0')?.notes).toBe('a');
    expect(library.list()).toEqual([
      {
        name: 'card',
        versions: [{ version: '1.0.0', hash: first.published.hash, notes: 'a', publishedAt: 't' }],
      },
    ]);
  });

  it('refuses bad names, versions and notes and works as a core store', () => {
    const library = createMemoryLibrary();
    expect(
      library.publish({
        name: 'bad name',
        version: '1.0.0',
        template: CARD,
        notes: '',
        publishedAt: 't',
      }).ok,
    ).toBe(false);
    expect(
      library.publish({ name: 'card', version: 'v1', template: CARD, notes: '', publishedAt: 't' })
        .ok,
    ).toBe(false);
    expect(
      library.publish({
        name: 'card',
        version: '1.0.0',
        template: CARD,
        notes: 'x'.repeat(1001),
        publishedAt: 't',
      }).ok,
    ).toBe(false);
    expect(library.list()).toEqual([]);
    publish(library, 'card', CARD);
    expect(libraryStore(library).get('card', '1.0.0')?.template).toEqual(CARD);
    expect(libraryStore(library).get('card', '9.9.9')).toBeUndefined();
    expect(latestVersion(library.list()[0])).toBe('1.0.0');
  });
});

describe('publish planning', () => {
  it('plans the first version, then bumps and refuses unchanged content', () => {
    const library = createMemoryLibrary();
    const first = planPublish({ library, name: 'card', template: CARD, bump: 'patch', notes: '' });
    expect(first).toMatchObject({ ok: true, plan: { version: '1.0.0', previous: undefined } });
    publish(library, 'card', CARD);
    const unchanged = planPublish({
      library,
      name: 'card',
      template: CARD,
      bump: 'patch',
      notes: '',
    });
    expect(unchanged).toMatchObject({ ok: false });
    const changed: JsonValue = { schemaVersion: '1.0.0', name: 'Card', body: [] };
    expect(
      planPublish({ library, name: 'card', template: changed, bump: 'minor', notes: '' }),
    ).toMatchObject({
      ok: true,
      plan: { version: '1.1.0', previous: '1.0.0' },
    });
  });

  it('refuses invalid components, bad names and slot constructs in a host template', () => {
    const library = createMemoryLibrary();
    expect(
      planPublish({
        library,
        name: 'x',
        template: { schemaVersion: '1.0.0' },
        bump: 'minor',
        notes: '',
      }),
    ).toMatchObject({ ok: false });
    expect(
      planPublish({ library, name: '1bad', template: CARD, bump: 'minor', notes: '' }),
    ).toMatchObject({ ok: false });
    const hostValid = validateTemplate(CARD, { registry: createDefaultRegistry() });
    expect(hostValid.valid).toBe(false);
  });

  it('refuses unpinned, missing and cyclic dependencies', () => {
    const library = createMemoryLibrary();
    publish(library, 'card', CARD);
    const unpinned: JsonValue = {
      schemaVersion: '1.0.0',
      imports: [{ alias: 'c', ref: 'card' }],
      body: [{ id: 'i', type: 'component', ref: 'card' }],
    };
    expect(
      planPublish({ library, name: 'wrap', template: unpinned, bump: 'minor', notes: '' }),
    ).toMatchObject({ ok: false });
    expect(
      planPublish({
        library,
        name: 'wrap',
        template: host('ghost@1.0.0'),
        bump: 'minor',
        notes: '',
      }),
    ).toMatchObject({ ok: false });
    expect(
      planPublish({
        library,
        name: 'wrap',
        template: host('card@1.0.0'),
        bump: 'minor',
        notes: '',
      }),
    ).toMatchObject({ ok: true });
    expect(
      planPublish({
        library,
        name: 'card',
        template: host('card@1.0.0'),
        bump: 'minor',
        notes: '',
      }),
    ).toMatchObject({ ok: false });
    publish(library, 'wrap', host('card@1.0.0'));
    const loop = planPublish({
      library,
      name: 'card',
      template: host('wrap@1.0.0'),
      bump: 'major',
      notes: '',
    });
    expect(loop).toMatchObject({ ok: false });
  });

  it('leaves the library unchanged after every refusal', () => {
    const library = createMemoryLibrary();
    publish(library, 'card', CARD);
    const before = JSON.stringify(library.list());
    planPublish({ library, name: 'card', template: CARD, bump: 'minor', notes: '' });
    planPublish({
      library,
      name: 'card',
      template: { schemaVersion: '1.0.0' },
      bump: 'minor',
      notes: '',
    });
    expect(JSON.stringify(library.list())).toBe(before);
  });
});

describe('references', () => {
  it('finds the same references as the core dependency extractor', () => {
    const doc = host('card@1.0.0', 'wrap@2.1.0');
    const validated = validateTemplate(doc, { registry: createDefaultRegistry() });
    if (validated.template === undefined) throw new Error('invalid');
    expect(referencesOf(doc)).toEqual(
      extractDependencies(validated.template).map((entry) => entry.ref),
    );
  });

  it('rewrites only the named reference and keeps the document valid', () => {
    const doc = host('card@1.0.0', 'other@1.0.0');
    const result = repin(doc, 'card@1.0.0', 'card@1.1.0');
    expect(result.changed).toBe(2);
    expect(referencesOf(result.document)).toEqual(['card@1.1.0', 'other@1.0.0']);
    expect(referencesOf(doc)).toEqual(['card@1.0.0', 'other@1.0.0']);
    expect(repin(doc, 'missing@1.0.0', 'x@1.0.0')).toEqual({ document: doc, changed: 0 });
    expect(validateTemplate(result.document, { registry: createDefaultRegistry() }).valid).toBe(
      true,
    );
    const all = repinAll(host('card@1.0.0', 'card@1.1.0'), 'card', '2.0.0');
    expect(referencesOf(all.document)).toEqual(['card@2.0.0']);
    expect(JSON.stringify(all.document)).toContain('"imports":[{"alias":"c0","ref":"card@2.0.0"}]');
  });

  it('adds an import with a unique alias and is idempotent', () => {
    const once = addImport({ schemaVersion: '1.0.0', body: [] }, 'card@1.0.0');
    expect(once.changed).toBe(1);
    expect(addImport(once.document, 'card@1.0.0').changed).toBe(0);
    const twice = addImport(once.document, 'card@2.0.0');
    expect(JSON.stringify(twice.document)).toContain('"alias":"card2"');
    expect(uniqueAlias([], '9lives')).toBe('c9lives');
    expect(rewriteReferences('x', () => 'y')).toEqual({ document: 'x', changed: 0 });
  });
});

describe('dependents', () => {
  function catalog(entries: readonly CatalogEntry[]): Catalog {
    return { entries: () => entries };
  }

  it('lists direct and transitive dependents', () => {
    const entries: CatalogEntry[] = [
      { id: 'tpl-a', kind: 'template', template: host('wrap@1.0.0') },
      { id: 'tpl-b', kind: 'template', template: host('card@1.0.0') },
      { id: 'tpl-c', kind: 'template', template: host('other@1.0.0') },
      { id: 'wrap', kind: 'component', ref: 'wrap@1.0.0', template: host('card@1.0.0') },
    ];
    expect(findDependents(catalog(entries), 'card@1.0.0')).toEqual([
      { id: 'tpl-a', kind: 'template', direct: false, via: ['wrap@1.0.0'] },
      { id: 'tpl-b', kind: 'template', direct: true, via: [] },
      { id: 'wrap', kind: 'component', direct: true, via: [] },
    ]);
    expect(findDependents(catalog(entries), 'ghost@1.0.0')).toEqual([]);
  });

  it('equals a brute force closure on generated catalogs', () => {
    let seed = 5;
    const next = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let run = 0; run < 30; run += 1) {
      const count = 3 + Math.floor(next() * 8);
      const entries: CatalogEntry[] = [];
      for (let i = 0; i < count; i += 1) {
        const deps: string[] = [];
        for (let j = 0; j < i; j += 1) if (next() < 0.3) deps.push(`c${String(j)}@1.0.0`);
        entries.push({
          id: `c${String(i)}`,
          kind: 'component',
          ref: `c${String(i)}@1.0.0`,
          template: host(...deps),
        });
      }
      const target = 'c0@1.0.0';
      const closure = new Set<string>();
      let grew = true;
      while (grew) {
        grew = false;
        for (const entry of entries) {
          const refs = referencesOf(entry.template);
          if (
            (refs.includes(target) || refs.some((ref) => closure.has(ref))) &&
            !closure.has(entry.ref ?? '')
          ) {
            closure.add(entry.ref ?? '');
            grew = true;
          }
        }
      }
      const found = findDependents(catalog(entries), target).map((entry) => `${entry.id}@1.0.0`);
      expect(new Set(found)).toEqual(closure);
    }
  });
});
