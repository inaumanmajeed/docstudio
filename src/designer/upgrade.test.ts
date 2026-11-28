import { describe, expect, it } from 'vitest';
import { createDefaultRegistry, validateTemplate, type JsonValue } from '../core/index.js';
import { createMemoryLibrary, type PublishedComponent } from './library.js';
import { findDependents, referencesOf } from './references.js';
import { libraryEntries, pinStatuses, previewRepin, upgradeAllToLatest } from './upgrade.js';

function card(extra: JsonValue[], slot: string): JsonValue {
  return {
    schemaVersion: '1.0.0',
    body: [
      { id: 'heading', type: 'text', content: [{ path: '$props.title' }] },
      ...extra,
      { id: 'slot', type: 'slot', slot },
    ],
  };
}

function entry(version: string, template: JsonValue): PublishedComponent {
  return { name: 'card', version, template, hash: `h${version}`, notes: '', publishedAt: 't' };
}

const LIBRARY = createMemoryLibrary([
  entry('1.0.0', card([], 'main')),
  entry('1.1.0', card([{ id: 'n', type: 'text', content: ['note'] }], 'main')),
  entry('2.0.0', card([], 'body')),
]);

const DOCUMENT: JsonValue = {
  schemaVersion: '1.0.0',
  imports: [{ alias: 'card', ref: 'card@1.0.0' }],
  body: [
    {
      id: 'inst',
      type: 'component',
      ref: 'card@1.0.0',
      props: { title: 'Hi' },
      slots: { main: [{ id: 'inside', type: 'text', content: ['in'] }] },
    },
  ],
};

describe('impact preview', () => {
  it('shows diagnostics before and after and what an upgrade adds or resolves', () => {
    const minor = previewRepin({
      document: DOCUMENT,
      from: 'card@1.0.0',
      to: 'card@1.1.0',
      library: LIBRARY,
      data: {},
    });
    expect(minor).toMatchObject({ ok: true, added: [], resolved: [] });
    const major = previewRepin({
      document: DOCUMENT,
      from: 'card@1.0.0',
      to: 'card@2.0.0',
      library: LIBRARY,
      data: {},
    });
    expect(major.ok).toBe(true);
    if (!major.ok) return;
    expect(major.before).toEqual([]);
    expect(major.added.map((d) => d.code)).toContain('UNKNOWN_SLOT');
    expect(referencesOf(major.document)).toEqual(['card@2.0.0']);
    expect(referencesOf(DOCUMENT)).toEqual(['card@1.0.0']);
    expect(validateTemplate(major.document, { registry: createDefaultRegistry() }).valid).toBe(
      true,
    );
  });

  it('refuses a missing target, an unused source and a result that cannot compile', () => {
    expect(
      previewRepin({
        document: DOCUMENT,
        from: 'card@1.0.0',
        to: 'card@9.9.9',
        library: LIBRARY,
        data: {},
      }),
    ).toEqual({
      ok: false,
      reason: 'card@9.9.9 is not in the library',
    });
    expect(
      previewRepin({
        document: DOCUMENT,
        from: 'other@1.0.0',
        to: 'card@1.1.0',
        library: LIBRARY,
        data: {},
      }),
    ).toMatchObject({ ok: false });
  });

  it('shows a rollback as the reverse direction and resolves what the upgrade added', () => {
    const up = previewRepin({
      document: DOCUMENT,
      from: 'card@1.0.0',
      to: 'card@2.0.0',
      library: LIBRARY,
      data: {},
    });
    if (!up.ok) throw new Error('no preview');
    const back = previewRepin({
      document: up.document,
      from: 'card@2.0.0',
      to: 'card@1.0.0',
      library: LIBRARY,
      data: {},
    });
    expect(back).toMatchObject({ ok: true });
    if (!back.ok) return;
    expect(back.resolved.map((d) => d.code)).toContain('UNKNOWN_SLOT');
    expect(back.document).toEqual(DOCUMENT);
  });
});

describe('pins', () => {
  it('reports status per reference and upgrades all pins to the latest version', () => {
    const statuses = pinStatuses(DOCUMENT, LIBRARY);
    expect(statuses).toEqual([
      {
        ref: 'card@1.0.0',
        name: 'card',
        version: '1.0.0',
        latest: '2.0.0',
        known: true,
        newer: true,
        versions: ['1.0.0', '1.1.0', '2.0.0'],
      },
    ]);
    const all = upgradeAllToLatest(DOCUMENT, LIBRARY);
    expect(all.changed).toBe(2);
    expect(referencesOf(all.document)).toEqual(['card@2.0.0']);
    expect(pinStatuses(all.document, LIBRARY)[0]?.newer).toBe(false);
    const unknown: JsonValue = {
      schemaVersion: '1.0.0',
      body: [{ id: 'x', type: 'component', ref: 'ghost@1.0.0' }],
    };
    expect(pinStatuses(unknown, LIBRARY)[0]).toMatchObject({ known: false, newer: false });
  });

  it('lists library components as catalog entries for the dependents scan', () => {
    const wrap = createMemoryLibrary([
      entry('1.0.0', card([], 'main')),
      {
        name: 'wrap',
        version: '1.0.0',
        template: {
          schemaVersion: '1.0.0',
          imports: [{ alias: 'c', ref: 'card@1.0.0' }],
          body: [{ id: 'i', type: 'component', ref: 'card@1.0.0' }],
        },
        hash: 'w',
        notes: '',
        publishedAt: 't',
      },
    ]);
    const found = findDependents({ entries: () => libraryEntries(wrap) }, 'card@1.0.0');
    expect(found).toEqual([{ id: 'wrap@1.0.0', kind: 'component', direct: true, via: [] }]);
  });
});
