import { describe, expect, it } from 'vitest';
import { matchesRegionShow, resolveRegionsForPage } from './regions.js';
import type { Rdt, RdtNode, RdtPageRegion } from './types.js';

const textNode = (id: string): RdtNode => ({
  id,
  kind: 'text',
  style: {},
  runs: [{ text: id, bound: false }],
});

const PAGE: Rdt['page'] = {
  width: 210,
  height: 297,
  orientation: 'portrait',
  margins: [10, 10, 10, 10],
  direction: 'ltr',
  mode: 'flow',
  locale: 'en',
};

function rdt(overrides: Partial<Rdt> = {}): Rdt {
  return { rdtVersion: '1', page: PAGE, body: [], ...overrides };
}

function region(overrides: Partial<RdtPageRegion> = {}): RdtPageRegion {
  return {
    id: 'r',
    slot: 'header',
    show: 'all',
    height: 10,
    gap: 0,
    children: [textNode('r-text')],
    ...overrides,
  };
}

describe('matchesRegionShow', () => {
  it('"all" matches every page', () => {
    for (const p of [1, 2, 3, 91, 500]) expect(matchesRegionShow('all', p, 500)).toBe(true);
  });
  it('"first" matches only page 1', () => {
    expect(matchesRegionShow('first', 1, 10)).toBe(true);
    expect(matchesRegionShow('first', 2, 10)).toBe(false);
  });
  it('"notFirst" matches every page but the first', () => {
    expect(matchesRegionShow('notFirst', 1, 10)).toBe(false);
    expect(matchesRegionShow('notFirst', 2, 10)).toBe(true);
  });
  it('"last" matches only the final page', () => {
    expect(matchesRegionShow('last', 10, 10)).toBe(true);
    expect(matchesRegionShow('last', 9, 10)).toBe(false);
  });
  it('"notLast" matches every page but the final one', () => {
    expect(matchesRegionShow('notLast', 10, 10)).toBe(false);
    expect(matchesRegionShow('notLast', 9, 10)).toBe(true);
  });
  it('"odd" and "even" match physical page parity', () => {
    expect(matchesRegionShow('odd', 1, 10)).toBe(true);
    expect(matchesRegionShow('odd', 2, 10)).toBe(false);
    expect(matchesRegionShow('even', 2, 10)).toBe(true);
    expect(matchesRegionShow('even', 1, 10)).toBe(false);
  });
  it('"first" and "last" both match on a single page document', () => {
    expect(matchesRegionShow('first', 1, 1)).toBe(true);
    expect(matchesRegionShow('last', 1, 1)).toBe(true);
  });
  it('"first" and "last" overlap correctly on a two page document', () => {
    expect(matchesRegionShow('first', 1, 2)).toBe(true);
    expect(matchesRegionShow('last', 1, 2)).toBe(false);
    expect(matchesRegionShow('first', 2, 2)).toBe(false);
    expect(matchesRegionShow('last', 2, 2)).toBe(true);
  });
});

describe('resolveRegionsForPage', () => {
  it('resolves an empty slot to undefined when nothing matches', () => {
    const resolved = resolveRegionsForPage(rdt(), 1, 10);
    expect(resolved.header).toBeUndefined();
    expect(resolved.subheader).toBeUndefined();
    expect(resolved.footer).toBeUndefined();
  });
  it('treats page.header and page.footer as an implicit "all" entry', () => {
    const tree = rdt({
      header: { height: 20, children: [textNode('h')] },
      footer: { height: 15, children: [textNode('f')] },
    });
    for (const page of [1, 2, 10]) {
      const resolved = resolveRegionsForPage(tree, page, 10);
      expect(resolved.header).toMatchObject({ height: 20 });
      expect(resolved.footer).toMatchObject({ height: 15 });
    }
  });
  it('a matching page.regions entry overrides the implicit header on the pages it applies to', () => {
    const tree = rdt({
      header: { height: 20, children: [textNode('h')] },
      regions: [region({ id: 'letterhead', slot: 'header', show: 'first', height: 40 })],
    });
    expect(resolveRegionsForPage(tree, 1, 3).header).toMatchObject({
      id: 'letterhead',
      height: 40,
    });
    expect(resolveRegionsForPage(tree, 2, 3).header).toMatchObject({ id: undefined, height: 20 });
  });
  it('the last matching entry wins when more than one region targets the same slot and page', () => {
    const tree = rdt({
      regions: [
        region({ id: 'a', slot: 'footer', show: 'all', height: 10 }),
        region({ id: 'b', slot: 'footer', show: 'last', height: 15 }),
      ],
    });
    expect(resolveRegionsForPage(tree, 1, 2).footer).toMatchObject({ id: 'a' });
    expect(resolveRegionsForPage(tree, 2, 2).footer).toMatchObject({ id: 'b' });
  });
  it('array order decides the winner even when a later entry is less specific', () => {
    const tree = rdt({
      regions: [
        region({ id: 'specific', slot: 'footer', show: 'last', height: 15 }),
        region({ id: 'general', slot: 'footer', show: 'all', height: 10 }),
      ],
    });
    expect(resolveRegionsForPage(tree, 2, 2).footer).toMatchObject({ id: 'general' });
  });
  it('resolves header, subheader and footer independently from different regions', () => {
    const tree = rdt({
      regions: [
        region({ id: 'hdr', slot: 'header', show: 'all' }),
        region({ id: 'sub', slot: 'subheader', show: 'notFirst' }),
        region({ id: 'ftr', slot: 'footer', show: 'odd' }),
      ],
    });
    const page1 = resolveRegionsForPage(tree, 1, 4);
    expect(page1.header?.id).toBe('hdr');
    expect(page1.subheader).toBeUndefined();
    expect(page1.footer?.id).toBe('ftr');
    const page2 = resolveRegionsForPage(tree, 2, 4);
    expect(page2.subheader?.id).toBe('sub');
    expect(page2.footer).toBeUndefined();
  });
  it('carries height, gap and children through unchanged', () => {
    const tree = rdt({ regions: [region({ height: 'auto', gap: 3 })] });
    const resolved = resolveRegionsForPage(tree, 1, 1);
    expect(resolved.header).toMatchObject({ height: 'auto', gap: 3 });
    expect(resolved.header?.children).toHaveLength(1);
  });
});
