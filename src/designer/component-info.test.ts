import { describe, expect, it } from 'vitest';
import { createDefaultRegistry, validateTemplate, type JsonValue } from '../core/index.js';
import { declaredSlots, importsOf, planInstance, propNames, slotNames } from './component-info.js';
import { createMemoryLibrary } from './library.js';
import { buildIndex } from './model.js';

const CARD: JsonValue = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 't',
      type: 'text',
      content: [
        { path: '$props.title' },
        { path: '$props.sub.x', fallback: { path: '$props.alt' } },
      ],
    },
    { id: 'a', type: 'slot', slot: 'main' },
    { id: 'b', type: 'stack', children: [{ id: 'c', type: 'slot', slot: 'footer' }] },
  ],
};

describe('component information', () => {
  it('finds the props a component reads and the slots it declares', () => {
    expect(propNames(CARD)).toEqual(['alt', 'sub', 'title']);
    expect(slotNames(CARD)).toEqual(['footer', 'main']);
    expect(propNames({ schemaVersion: '1.0.0', body: [] })).toEqual([]);
    const library = createMemoryLibrary([
      { name: 'card', version: '1.0.0', template: CARD, hash: 'h', notes: '', publishedAt: 't' },
    ]);
    expect(declaredSlots(library, 'card@1.0.0')).toEqual(['footer', 'main']);
    expect(declaredSlots(library, 'card@9.0.0')).toEqual([]);
    expect(declaredSlots(undefined, 'card@1.0.0')).toEqual([]);
    expect(declaredSlots(library, 3)).toEqual([]);
  });

  it('plans an instance with a unique id and a pinned import that validates', () => {
    const document: JsonValue = {
      schemaVersion: '1.0.0',
      body: [{ id: 'card-1', type: 'text', content: ['x'] }],
    };
    const plan = planInstance(document, buildIndex(document), 'card@1.0.0', ['title']);
    expect(plan.node).toEqual({
      id: 'card-2',
      type: 'component',
      ref: 'card@1.0.0',
      props: { title: '' },
    });
    expect(importsOf(plan.document)).toEqual([{ alias: 'card', ref: 'card@1.0.0' }]);
    const body = [{ id: 'card-1', type: 'text', content: ['x'] }, plan.node];
    const full: JsonValue = { schemaVersion: '1.0.0', imports: importsOf(plan.document), body };
    expect(validateTemplate(full, { registry: createDefaultRegistry() }).valid).toBe(true);
  });
});
