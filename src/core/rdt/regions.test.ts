import { describe, expect, it } from 'vitest';
import {
  marginsByKind,
  marginsForKind,
  matchesRegionShow,
  resolveRegionsForPage,
  tooTallKinds,
} from './regions.js';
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

describe('marginsForKind and marginsByKind (reservation)', () => {
  it('reserves nothing with no header, footer or regions', () => {
    const margins = marginsByKind(rdt(), new Map());
    expect(margins.first).toEqual({ top: 0, bottom: 0 });
    expect(margins.odd).toEqual({ top: 0, bottom: 0 });
    expect(margins.even).toEqual({ top: 0, bottom: 0 });
  });
  it('reserves the implicit header and footer height on every kind', () => {
    const tree = rdt({
      header: { height: 20, children: [] },
      footer: { height: 15, children: [] },
    });
    const margins = marginsByKind(tree, new Map());
    for (const kind of ['first', 'odd', 'even'] as const) {
      expect(margins[kind]).toEqual({ top: 20, bottom: 15 });
    }
  });
  it('first, odd and even differ when regions target specific kinds', () => {
    const tree = rdt({
      header: { height: 10, children: [] },
      regions: [
        region({ id: 'letterhead', slot: 'header', show: 'first', height: 40 }),
        region({ id: 'evenMark', slot: 'footer', show: 'even', height: 25 }),
      ],
    });
    const margins = marginsByKind(tree, new Map());
    expect(margins.first.top).toBe(40);
    expect(margins.odd.top).toBe(10);
    expect(margins.even.top).toBe(10);
    expect(margins.first.bottom).toBe(0);
    expect(margins.odd.bottom).toBe(0);
    expect(margins.even.bottom).toBe(25);
  });
  it('a "last" or "notLast" region reserves its height on every kind', () => {
    const tree = rdt({
      regions: [region({ id: 'closing', slot: 'footer', show: 'last', height: 30 })],
    });
    const margins = marginsByKind(tree, new Map());
    expect(margins.first.bottom).toBe(30);
    expect(margins.odd.bottom).toBe(30);
    expect(margins.even.bottom).toBe(30);
  });
  it('page 1 is also physically odd: a show "odd" region reserves on the first kind too', () => {
    const tree = rdt({
      regions: [region({ id: 'o', slot: 'footer', show: 'odd', height: 12 })],
    });
    const margins = marginsByKind(tree, new Map());
    expect(margins.first.bottom).toBe(12);
    expect(margins.odd.bottom).toBe(12);
    expect(margins.even.bottom).toBe(0);
  });
  it('resolves "auto" heights from the measured map', () => {
    const tree = rdt({
      regions: [region({ id: 'sub', slot: 'subheader', show: 'all', height: 'auto', gap: 2 })],
    });
    const unmeasured = marginsForKind(tree, 'even', new Map());
    expect(unmeasured.top).toBe(0);
    const measured = marginsForKind(tree, 'even', new Map([['sub', 18]]));
    expect(measured.top).toBe(20);
  });
  it('adds the gap only when the region is actually present', () => {
    const tree = rdt({ header: { height: 20, children: [] } });
    expect(marginsForKind(tree, 'even', new Map())).toEqual({ top: 20, bottom: 0 });
    const withSubheader = rdt({
      header: { height: 20, children: [] },
      regions: [region({ id: 's', slot: 'subheader', show: 'all', height: 8, gap: 3 })],
    });
    expect(marginsForKind(withSubheader, 'even', new Map())).toEqual({ top: 31, bottom: 0 });
  });
  it('clamps a hostile out of range height and gap defensively', () => {
    const tree = rdt({
      regions: [region({ id: 'h', slot: 'header', show: 'all', height: 99999, gap: -5 })],
    });
    expect(marginsForKind(tree, 'even', new Map())).toEqual({ top: 500, bottom: 0 });
  });
});

describe('tooTallKinds', () => {
  const page = { height: 297, margins: [10, 10, 10, 10] as const };
  it('is empty when the body keeps at least 20mm on every kind', () => {
    const margins = {
      first: { top: 10, bottom: 10 },
      odd: { top: 10, bottom: 10 },
      even: { top: 10, bottom: 10 },
    };
    expect(tooTallKinds(page, margins)).toEqual([]);
  });
  it('names exactly the kinds whose body falls below 20mm', () => {
    const margins = {
      first: { top: 280, bottom: 0 },
      odd: { top: 10, bottom: 10 },
      even: { top: 10, bottom: 10 },
    };
    expect(tooTallKinds(page, margins)).toEqual(['first']);
  });
});
