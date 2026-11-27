import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { asObject, cloneJsonObject } from './json-test-helpers.fixture.js';
import type { JsonObject, JsonValue } from './json.js';
import { NODE_TYPES } from './template/schema.js';
import { templateArbitrary } from './template.arbitrary.fixture.js';
import { validateTemplateStructure } from './validation/structure.js';

const isObject = (value: JsonValue | undefined): value is JsonObject =>
  asObject(value) !== undefined;

const toJson = (value: unknown): JsonObject => cloneJsonObject(value);

interface Located {
  readonly pointer: string;
  readonly node: JsonObject;
}

function collectNodes(value: JsonValue, pointer: string, found: Located[]): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      collectNodes(item, `${pointer}/${String(index)}`, found);
    });
    return;
  }
  if (!isObject(value)) return;
  const type = value['type'];
  if (
    typeof value['id'] === 'string' &&
    typeof type === 'string' &&
    NODE_TYPES.some((known) => known === type)
  ) {
    found.push({ pointer, node: value });
  }
  for (const [key, member] of Object.entries(value)) {
    if (key === 'props') continue;
    collectNodes(member, `${pointer}/${key}`, found);
  }
}

interface Mutation {
  readonly name: string;
  readonly applies: (node: JsonObject) => boolean;
  readonly apply: (node: JsonObject) => void;
  readonly expectedPrefix: (pointer: string) => string;
}

const mutations: readonly Mutation[] = [
  {
    name: 'unknown property',
    applies: () => true,
    apply: (n) => {
      n['zzUnknown'] = 1;
    },
    expectedPrefix: (p) => p,
  },
  {
    name: 'unknown node type',
    applies: () => true,
    apply: (n) => {
      n['type'] = 'bogus';
    },
    expectedPrefix: (p) => `${p}/type`,
  },
  {
    name: 'missing id',
    applies: () => true,
    apply: (n) => {
      delete n['id'];
    },
    expectedPrefix: (p) => p,
  },
  {
    name: 'wrong style value',
    applies: () => true,
    apply: (n) => {
      n['style'] = { fontSize: 'big' };
    },
    expectedPrefix: (p) => `${p}/style`,
  },
  {
    name: 'hostile colour',
    applies: () => true,
    apply: (n) => {
      n['style'] = { color: 'url(x)' };
    },
    expectedPrefix: (p) => `${p}/style`,
  },
  {
    name: 'non-array children',
    applies: (n) => Array.isArray(n['children']),
    apply: (n) => {
      n['children'] = 'x';
    },
    expectedPrefix: (p) => `${p}/children`,
  },
  {
    name: 'malformed expression',
    applies: (n) => n['type'] === 'text',
    apply: (n) => {
      n['content'] = [{ fn: 5, args: [] }];
    },
    expectedPrefix: (p) => `${p}/content`,
  },
  {
    name: 'wrong frame',
    applies: () => true,
    apply: (n) => {
      n['frame'] = { x: 'a', y: 1 };
    },
    expectedPrefix: (p) => `${p}/frame`,
  },
];

describe('schema and types conformance', () => {
  it('accepts every template the typed generator can produce', () => {
    fc.assert(
      fc.property(templateArbitrary, (template) => {
        const result = validateTemplateStructure(toJson(template));
        expect(result.diagnostics).toEqual([]);
        expect(result.valid).toBe(true);
      }),
      { numRuns: 400 },
    );
  });
  it('rejects every mutation at the expected location', () => {
    fc.assert(
      fc.property(templateArbitrary, fc.nat(), (template, pick) => {
        const base = toJson(template);
        const nodes: Located[] = [];
        collectNodes(base, '', nodes);
        if (nodes.length === 0) return;
        for (const mutation of mutations) {
          const candidates = nodes.filter((n) => mutation.applies(n.node));
          if (candidates.length === 0) continue;
          const target = candidates[pick % candidates.length];
          if (target === undefined) continue;
          const mutated = toJson(base);
          const located: Located[] = [];
          collectNodes(mutated, '', located);
          const index = nodes.indexOf(target);
          const victim = located[index];
          if (victim === undefined) continue;
          mutation.apply(victim.node);
          const result = validateTemplateStructure(mutated);
          expect(result.valid, `${mutation.name} at ${victim.pointer}`).toBe(false);
          const prefix = mutation.expectedPrefix(victim.pointer);
          expect(
            result.diagnostics.some((d) => d.path === prefix || d.path.startsWith(`${prefix}/`)),
            `${mutation.name}: expected a diagnostic at ${prefix}, got ${JSON.stringify(result.diagnostics.map((d) => d.path))}`,
          ).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });
  it('rejects a mutated top-level property', () => {
    fc.assert(
      fc.property(templateArbitrary, (template) => {
        const mutated = toJson(template);
        mutated['zzUnknown'] = true;
        const result = validateTemplateStructure(mutated);
        expect(result.valid).toBe(false);
        expect(result.diagnostics.some((d) => d.path === '')).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});
