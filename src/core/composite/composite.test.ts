import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { normalizeLimits } from '../limits.js';
import { templateArbitrary } from '../template.arbitrary.fixture.js';
import type { Template } from '../template/types.js';
import { isValidTemplate } from '../validation/structure.js';
import { validateTemplate } from '../validation/template.js';
import { extractDependencies } from './dependencies.js';
import { expandComponents } from './expand.js';
import type { ComponentStore, ExpandedNode } from './types.js';

const text = (id: string, ...content: unknown[]): Record<string, unknown> => ({
  id,
  type: 'text',
  content,
});
const template = (
  body: unknown[],
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({
  schemaVersion: '1.0.0',
  body,
  ...extra,
});

function storeOf(entries: Record<string, unknown>): ComponentStore & { reads: string[] } {
  const reads: string[] = [];
  return {
    reads,
    get(name, version) {
      const key = `${name}@${version}`;
      reads.push(key);
      return Object.hasOwn(entries, key) ? { template: entries[key] } : undefined;
    },
  };
}

function structural(input: unknown): Template {
  if (!isValidTemplate(input)) throw new Error('structurally invalid');
  return input;
}

function host(body: unknown[], imports: [string, string][]): Template {
  const result = validateTemplate(
    template(body, { imports: imports.map(([alias, ref]) => ({ alias, ref })) }),
  );
  if (result.template === undefined) throw new Error(JSON.stringify(result.diagnostics));
  return result.template;
}

const card = template([
  {
    id: 'box',
    type: 'stack',
    children: [text('title', { path: '$props.title' }), { id: 'main', type: 'slot', slot: 'main' }],
  },
]);

const call = (id: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  id,
  type: 'component',
  ref: 'card@1.0.0',
  ...extra,
});

function idsOf(nodes: readonly ExpandedNode[], found: string[] = []): string[] {
  for (const node of nodes) {
    found.push(node.id);
    if ('children' in node) idsOf(node.children, found);
    if (node.type === 'repeater' && node.empty !== undefined) idsOf(node.empty, found);
  }
  return found;
}

describe('expansion', () => {
  const store = storeOf({ 'card@1.0.0': card });
  it('replaces a call with a scope marker holding props and the component body', () => {
    const input = host(
      [call('c1', { props: { title: 'Hello' }, slots: { main: [text('in', 'body')] } })],
      [['card', 'card@1.0.0']],
    );
    const result = expandComponents(input, { store });
    expect(result.diagnostics).toEqual([]);
    const [scope] = result.expanded.body;
    expect(scope).toMatchObject({
      type: 'componentScope',
      id: 'c1',
      ref: 'card@1.0.0',
      props: { title: 'Hello' },
      origin: '/body/0',
    });
    expect(scope).not.toHaveProperty('slots');
    const stack = scope && 'children' in scope ? scope.children[0] : undefined;
    expect(stack).toMatchObject({ type: 'stack', id: 'c1:box', origin: 'card@1.0.0#/body/0' });
    const children = stack && 'children' in stack ? stack.children : [];
    expect(children.map((c) => c.id)).toEqual(['c1:title', 'c1:main']);
    const slot = children[1];
    expect(slot).toMatchObject({ type: 'slotContent', name: 'main' });
    expect(slot && 'children' in slot ? slot.children.map((c) => [c.id, c.origin]) : []).toEqual([
      ['in', '/body/0/slots/main/0'],
    ]);
  });
  it('keeps ids unique across instances of the same component', () => {
    const input = host([call('a'), call('b'), call('c')], [['card', 'card@1.0.0']]);
    const ids = idsOf(expandComponents(input, { store }).expanded.body);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('loads and validates each component once however often it is used', () => {
    const counting = storeOf({ 'card@1.0.0': card });
    const input = host([call('a'), call('b'), call('c')], [['card', 'card@1.0.0']]);
    expandComponents(input, { store: counting });
    expect(counting.reads).toEqual(['card@1.0.0']);
  });
  it('treats missing slot content as empty and warns about unknown slots', () => {
    const input = host(
      [call('a'), call('b', { slots: { nope: [text('x', 'y')] } })],
      [['card', 'card@1.0.0']],
    );
    const result = expandComponents(input, { store });
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        code: 'UNKNOWN_SLOT',
        severity: 'warning',
        path: '/body/1/slots/nope',
      }),
    ]);
  });
  it('keeps the caller scope for slot content inside nested components', () => {
    const outer = template([
      {
        id: 'wrap',
        type: 'component',
        ref: 'card@1.0.0',
        props: { title: 'inner' },
        slots: { main: [{ id: 'pass', type: 'slot', slot: 'content' }] },
      },
    ]);
    const outerWithImport = { ...outer, imports: [{ alias: 'card', ref: 'card@1.0.0' }] };
    const nested = storeOf({ 'card@1.0.0': card, 'outer@1.0.0': outerWithImport });
    const input = host(
      [
        {
          id: 'o',
          type: 'component',
          ref: 'outer@1.0.0',
          slots: { content: [text('leaf', 'deep')] },
        },
      ],
      [['outer', 'outer@1.0.0']],
    );
    const result = expandComponents(input, { store: nested });
    expect(result.diagnostics).toEqual([]);
    const ids = idsOf(result.expanded.body);
    expect(ids).toContain('leaf');
    expect(ids).toContain('o:wrap');
    expect(result.locks.map((l) => l.ref)).toEqual(['card@1.0.0', 'outer@1.0.0']);
  });
  it('expands page header and footer and returns the source', () => {
    const input = validateTemplate(
      template([text('b', 'x')], {
        imports: [{ alias: 'card', ref: 'card@1.0.0' }],
        page: { header: { height: 20, children: [call('h')] } },
      }),
    ).template;
    if (input === undefined) throw new Error('invalid');
    const result = expandComponents(input, { store });
    expect(result.expanded.header?.height).toBe(20);
    expect(result.expanded.header?.children[0]).toMatchObject({ type: 'componentScope', id: 'h' });
    expect(result.expanded.footer).toBeUndefined();
    expect(result.expanded.source).toBe(input);
  });
  it('expands components inside containers and repeaters', () => {
    const input = host(
      [
        {
          id: 'r',
          type: 'repeater',
          source: { path: 'items' },
          children: [call('in')],
          empty: [call('none')],
        },
      ],
      [['card', 'card@1.0.0']],
    );
    const result = expandComponents(input, { store });
    expect(idsOf(result.expanded.body)).toEqual(
      expect.arrayContaining(['r', 'in', 'in:box', 'none', 'none:box']),
    );
  });
});

describe('loading failures', () => {
  it('reports a missing version, an unpinned ref and a throwing store', () => {
    const empty = storeOf({});
    const input = host(
      [call('a'), { id: 'u', type: 'component', ref: 'card' }],
      [
        ['card', 'card@1.0.0'],
        ['plain', 'card'],
      ],
    );
    const result = expandComponents(input, { store: empty });
    expect(result.expanded.body).toEqual([]);
    expect(result.diagnostics.map((d) => [d.code, d.path])).toEqual([
      ['COMPONENT_NOT_FOUND', '/body/0/ref'],
      ['UNPINNED_COMPONENT', '/body/1/ref'],
    ]);
    const throwing: ComponentStore = {
      get() {
        throw new Error('secret connection string');
      },
    };
    const thrown = expandComponents(host([call('a')], [['card', 'card@1.0.0']]), {
      store: throwing,
    });
    expect(thrown.diagnostics[0]).toMatchObject({ code: 'COMPONENT_NOT_FOUND' });
    expect(JSON.stringify(thrown.diagnostics)).not.toContain('secret');
  });
  it('reports an invalid or unmigratable component at the call site', () => {
    const bad = storeOf({
      'card@1.0.0': { schemaVersion: '1.0.0', body: [{ id: 'x', type: 'bogus' }] },
      'old@1.0.0': { schemaVersion: '0.1.0', body: [] },
      'slotless@1.0.0': template([{ id: 's', type: 'component', ref: 'x@1.0.0' }]),
    });
    const input = host(
      [
        call('a'),
        { id: 'o', type: 'component', ref: 'old@1.0.0' },
        { id: 's', type: 'component', ref: 'slotless@1.0.0' },
      ],
      [
        ['card', 'card@1.0.0'],
        ['old', 'old@1.0.0'],
        ['slotless', 'slotless@1.0.0'],
      ],
    );
    const result = expandComponents(input, { store: bad });
    expect(result.diagnostics.map((d) => [d.code, d.path])).toEqual([
      ['COMPONENT_INVALID', '/body/0/ref'],
      ['COMPONENT_INVALID', '/body/1/ref'],
      ['COMPONENT_INVALID', '/body/2/ref'],
    ]);
    expect(result.locks).toEqual([]);
  });
  it('rejects slots in a host template but accepts them in components', () => {
    const hostWithSlot = validateTemplate(template([{ id: 's', type: 'slot', slot: 'x' }]));
    expect(hostWithSlot.valid).toBe(false);
    expect(hostWithSlot.diagnostics[0]).toMatchObject({ code: 'SCOPE_VIOLATION' });
    expect(validateTemplate(card, { allowProps: true, allowSlots: true }).valid).toBe(true);
  });
  it('warns that component page furniture is ignored', () => {
    const withPage = template([text('t', 'x')], { page: { header: { height: 10, children: [] } } });
    const result = expandComponents(host([call('a')], [['card', 'card@1.0.0']]), {
      store: storeOf({ 'card@1.0.0': withPage }),
    });
    expect(result.diagnostics[0]).toMatchObject({ code: 'COMPONENT_INVALID', severity: 'warning' });
    expect(result.locks).toHaveLength(1);
  });
});

describe('limits', () => {
  const chain = (length: number): Record<string, unknown> => {
    const entries: Record<string, unknown> = {};
    for (let i = 0; i < length; i += 1) {
      entries[`c${String(i)}@1.0.0`] = template(
        i === length - 1
          ? [text('leaf', 'end')]
          : [{ id: 'n', type: 'component', ref: `c${String(i + 1)}@1.0.0` }],
        i === length - 1
          ? {}
          : { imports: [{ alias: `c${String(i + 1)}`, ref: `c${String(i + 1)}@1.0.0` }] },
      );
    }
    return entries;
  };
  it('reports nesting beyond the depth limit', () => {
    const entries = chain(12);
    const input = host([{ id: 'top', type: 'component', ref: 'c0@1.0.0' }], [['c0', 'c0@1.0.0']]);
    const result = expandComponents(input, { store: storeOf(entries) });
    expect(
      result.diagnostics.some(
        (d) => d.code === 'LIMIT_EXCEEDED' && d.message.includes('deeper than 8'),
      ),
    ).toBe(true);
    const shallow = expandComponents(input, { store: storeOf(chain(8)) });
    expect(shallow.diagnostics).toEqual([]);
  });
  it('reports direct and indirect cycles with the chain', () => {
    const entries = {
      'a@1.0.0': template([{ id: 'x', type: 'component', ref: 'b@1.0.0' }], {
        imports: [{ alias: 'b', ref: 'b@1.0.0' }],
      }),
      'b@1.0.0': template([{ id: 'y', type: 'component', ref: 'a@1.0.0' }], {
        imports: [{ alias: 'a', ref: 'a@1.0.0' }],
      }),
      'self@1.0.0': template([{ id: 'z', type: 'component', ref: 'self@1.0.0' }], {
        imports: [{ alias: 's', ref: 'self@1.0.0' }],
      }),
    };
    const indirect = expandComponents(
      host([{ id: 't', type: 'component', ref: 'a@1.0.0' }], [['a', 'a@1.0.0']]),
      { store: storeOf(entries) },
    );
    expect(indirect.diagnostics).toEqual([
      expect.objectContaining({
        code: 'COMPOSITE_CYCLE',
        message: 'component cycle: a@1.0.0 > b@1.0.0 > a@1.0.0',
      }),
    ]);
    const direct = expandComponents(
      host([{ id: 't', type: 'component', ref: 'self@1.0.0' }], [['s', 'self@1.0.0']]),
      { store: storeOf(entries) },
    );
    expect(direct.diagnostics[0]).toMatchObject({ code: 'COMPOSITE_CYCLE' });
  });
  it('bounds the total number of expanded nodes', () => {
    const limits = normalizeLimits({ maxTemplateNodes: 50 }).limits;
    const calls = Array.from({ length: 40 }, (_, i) => call(`c${String(i)}`));
    const result = expandComponents(host(calls, [['card', 'card@1.0.0']]), {
      store: storeOf({ 'card@1.0.0': card }),
      limits,
    });
    expect(result.diagnostics.filter((d) => d.code === 'LIMIT_EXCEEDED')).toHaveLength(1);
    expect(idsOf(result.expanded.body).length).toBeLessThanOrEqual(50);
  });
});

describe('dependencies and locks', () => {
  it('lists imports and uses with flags, including slots and page regions', () => {
    const input = structural(
      template(
        [
          {
            id: 's',
            type: 'stack',
            children: [
              {
                id: 'c',
                type: 'component',
                ref: 'card@1.0.0',
                slots: { main: [{ id: 'n', type: 'component', ref: 'badge@2.0.0' }] },
              },
            ],
          },
        ],
        {
          imports: [
            { alias: 'card', ref: 'card@1.0.0' },
            { alias: 'unused', ref: 'zzz@1.0.0' },
          ],
          page: {
            footer: { height: 5, children: [{ id: 'f', type: 'component', ref: 'foot@1.0.0' }] },
          },
        },
      ),
    );
    expect(extractDependencies(input)).toEqual([
      {
        ref: 'badge@2.0.0',
        name: 'badge',
        version: '2.0.0',
        alias: undefined,
        imported: false,
        used: true,
      },
      {
        ref: 'card@1.0.0',
        name: 'card',
        version: '1.0.0',
        alias: 'card',
        imported: true,
        used: true,
      },
      {
        ref: 'foot@1.0.0',
        name: 'foot',
        version: '1.0.0',
        alias: undefined,
        imported: false,
        used: true,
      },
      {
        ref: 'zzz@1.0.0',
        name: 'zzz',
        version: '1.0.0',
        alias: 'unused',
        imported: true,
        used: false,
      },
    ]);
  });
  it('records a deterministic lock with the canonical hash', () => {
    const input = host([call('a')], [['card', 'card@1.0.0']]);
    const one = expandComponents(input, { store: storeOf({ 'card@1.0.0': card }) });
    const reordered: unknown = JSON.parse(JSON.stringify(card));
    const two = expandComponents(input, {
      store: storeOf({ 'card@1.0.0': reordered }),
    });
    expect(one.locks).toEqual(two.locks);
    expect(one.locks[0]).toMatchObject({ ref: 'card@1.0.0', name: 'card', version: '1.0.0' });
    expect(one.locks[0]?.hash).toMatch(/^sha256:[0-9a-f]{64}$/);
    const changed = expandComponents(input, {
      store: storeOf({
        'card@1.0.0': template([text('t', 'other'), { id: 's', type: 'slot', slot: 'main' }]),
      }),
    });
    expect(changed.locks[0]?.hash).not.toBe(one.locks[0]?.hash);
  });
  it('does not resolve hostile names through the store', () => {
    const input = structural(
      template([{ id: 'p', type: 'component', ref: 'constructor@1.0.0' }], {
        imports: [{ alias: 'c', ref: 'constructor@1.0.0' }],
      }),
    );
    const result = expandComponents(input, { store: storeOf({}) });
    expect(result.diagnostics.map((d) => d.code)).toEqual(['COMPONENT_NOT_FOUND']);
    const proto = validateTemplate(
      template([{ id: 'q', type: 'component', ref: '__proto__@1.0.0' }]),
    );
    expect(proto.valid).toBe(false);
  });
});

describe('robustness', () => {
  it('never throws on generated templates with an arbitrary store', () => {
    fc.assert(
      fc.property(templateArbitrary, fc.boolean(), (generated, giveCard) => {
        const store = storeOf(giveCard ? { 'card@1.0.0': card } : {});
        const first = expandComponents(generated, { store });
        const second = expandComponents(generated, { store });
        expect(JSON.stringify(first)).toBe(JSON.stringify(second));
      }),
      { numRuns: 150 },
    );
  });
});
