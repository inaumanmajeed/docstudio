import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { templateArbitrary } from '../template.arbitrary.fixture.js';
import { NODE_TYPES } from '../template/schema.js';
import { BUILTIN_TYPES, builtinDefinitions, createDefaultRegistry } from './builtins.js';
import { createRegistry, registerComponent } from './registry.js';

const leafDefinition = { type: 'badge', category: 'leaf', childSlots: [] } as const;

function collectIds(value: unknown, found: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) collectIds(item, found);
  } else if (typeof value === 'object' && value !== null) {
    const record: Record<string, unknown> = { ...value };
    if (typeof record['type'] === 'string' && typeof record['id'] === 'string')
      found.push(record['id']);
    for (const [key, member] of Object.entries(record)) {
      if (key !== 'slots') collectIds(member, found);
    }
  }
  return found;
}

describe('registry', () => {
  it('registers, looks up and lists definitions', () => {
    const registry = createRegistry();
    expect(registerComponent(registry, leafDefinition)).toEqual({
      registered: true,
      diagnostics: [],
    });
    expect(registry.has('badge')).toBe(true);
    expect(registry.get('badge')?.category).toBe('leaf');
    expect(registry.types()).toEqual(['badge']);
    expect(registry.get('missing')).toBeUndefined();
  });
  it('rejects duplicates with a diagnostic and keeps the first definition', () => {
    const registry = createRegistry();
    registerComponent(registry, leafDefinition);
    const again = registerComponent(registry, { ...leafDefinition, category: 'container' });
    expect(again.registered).toBe(false);
    expect(again.diagnostics[0]).toMatchObject({
      code: 'DUPLICATE_REGISTRATION',
      severity: 'error',
    });
    expect(registry.get('badge')?.category).toBe('leaf');
  });
  it('rejects invalid and prototype-unsafe names', () => {
    const registry = createRegistry();
    for (const type of [
      '',
      '1x',
      'a b',
      '__proto__',
      'constructor',
      'prototype',
      'x'.repeat(65),
      'a/b',
    ]) {
      const result = registerComponent(registry, { ...leafDefinition, type });
      expect(result.registered).toBe(false);
      expect(result.diagnostics[0]?.code).toBe('INVALID_REGISTRATION');
    }
    expect(registry.types()).toEqual([]);
  });
  it('cannot reach inherited members through lookups', () => {
    const registry = createDefaultRegistry();
    for (const name of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      expect(registry.has(name)).toBe(false);
      expect(registry.get(name)).toBeUndefined();
    }
  });
  it('freezes registered definitions and copies their slots', () => {
    const slots = ['children'];
    const registry = createRegistry();
    registry.register({ type: 'box', category: 'container', childSlots: slots });
    slots.push('evil');
    const definition = registry.get('box');
    expect(definition?.childSlots).toEqual(['children']);
    expect(Object.isFrozen(definition)).toBe(true);
    expect(Object.isFrozen(definition?.childSlots)).toBe(true);
  });
  it('keeps registries independent', () => {
    const a = createRegistry();
    const b = createRegistry();
    a.register(leafDefinition);
    expect(b.has('badge')).toBe(false);
    expect(createDefaultRegistry().has('badge')).toBe(false);
  });
});

describe('built-in definitions', () => {
  it('cover every schema node type except component, exactly once', () => {
    const expected = NODE_TYPES.filter((type) => type !== 'component').sort();
    expect([...BUILTIN_TYPES].sort()).toEqual(expected);
    expect(new Set(builtinDefinitions().map((d) => d.type)).size).toBe(17);
    expect([...createDefaultRegistry().types()].sort()).toEqual(expected);
  });
  it('have the expected categories and slots', () => {
    const registry = createDefaultRegistry();
    const summary = (type: string) => [
      registry.get(type)?.category,
      registry.get(type)?.childSlots,
    ];
    expect(summary('text')).toEqual(['leaf', []]);
    expect(summary('stack')).toEqual(['container', ['children']]);
    expect(summary('section')).toEqual(['container', ['children']]);
    expect(summary('table')).toEqual(['data', []]);
    expect(summary('repeater')).toEqual(['data', ['children', 'empty']]);
  });
  it('declare child slots that account for every nested node in generated templates', () => {
    const registry = createDefaultRegistry();
    const visit = (node: unknown, found: string[]): void => {
      if (typeof node !== 'object' || node === null || Array.isArray(node)) return;
      const record: Record<string, unknown> = { ...node };
      const type = record['type'];
      const id = record['id'];
      if (typeof type !== 'string' || typeof id !== 'string') return;
      found.push(id);
      for (const slot of registry.get(type)?.childSlots ?? []) {
        const children = record[slot];
        if (Array.isArray(children)) for (const child of children) visit(child, found);
      }
    };
    fc.assert(
      fc.property(templateArbitrary, (template) => {
        const viaSlots: string[] = [];
        for (const node of template.body) visit(node, viaSlots);
        const all = collectIds(template.body);
        expect(viaSlots.sort()).toEqual(all.sort());
      }),
      { numRuns: 100 },
    );
  });
});
