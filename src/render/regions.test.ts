import { describe, expect, it } from 'vitest';
import type { RdtNode } from '../core/index.js';
import type { PageBox } from './page.js';
import {
  allShowWinners,
  furnitureSources,
  marginsByKind,
  marginsForKind,
  needsRegionOverlay,
  oddEvenSelectors,
  tooTallKinds,
} from './regions.js';

const textNode = (id: string): RdtNode => ({
  id,
  kind: 'text',
  style: {},
  runs: [{ text: id, bound: false }],
});

const BOX: PageBox = { width: 210, height: 297, margins: [10, 10, 10, 10], background: undefined };

function rdt(overrides: Record<string, unknown> = {}): {
  readonly header?: { readonly height: number; readonly children: readonly RdtNode[] };
  readonly footer?: { readonly height: number; readonly children: readonly RdtNode[] };
  readonly regions?: readonly {
    readonly id: string;
    readonly slot: 'header' | 'subheader' | 'footer';
    readonly show: 'all' | 'first' | 'notFirst' | 'last' | 'notLast' | 'odd' | 'even';
    readonly height: number | 'auto';
    readonly gap: number;
    readonly children: readonly RdtNode[];
  }[];
} {
  return { ...overrides };
}

describe('needsRegionOverlay', () => {
  it('is false with no regions', () => {
    expect(needsRegionOverlay(rdt())).toBe(false);
  });
  it('is false when every region shows "all" with a numeric height', () => {
    expect(
      needsRegionOverlay(
        rdt({
          regions: [{ id: 'r', slot: 'header', show: 'all', height: 10, gap: 0, children: [] }],
        }),
      ),
    ).toBe(false);
  });
  it('is true when any region has a non "all" show', () => {
    expect(
      needsRegionOverlay(
        rdt({
          regions: [{ id: 'r', slot: 'header', show: 'first', height: 10, gap: 0, children: [] }],
        }),
      ),
    ).toBe(true);
  });
  it('is true when any region has an "auto" height, even with show "all"', () => {
    expect(
      needsRegionOverlay(
        rdt({
          regions: [{ id: 'r', slot: 'header', show: 'all', height: 'auto', gap: 0, children: [] }],
        }),
      ),
    ).toBe(true);
  });
});

describe('marginsForKind (reservation)', () => {
  it('reserves nothing with no header, footer or regions', () => {
    const margins = marginsByKind(furnitureSources(rdt()), new Map());
    expect(margins.first).toEqual({ top: 0, bottom: 0 });
    expect(margins.odd).toEqual({ top: 0, bottom: 0 });
    expect(margins.even).toEqual({ top: 0, bottom: 0 });
  });
  it('reserves the implicit header and footer height on every kind', () => {
    const sources = furnitureSources(
      rdt({ header: { height: 20, children: [] }, footer: { height: 15, children: [] } }),
    );
    const margins = marginsByKind(sources, new Map());
    for (const kind of ['first', 'odd', 'even'] as const) {
      expect(margins[kind]).toEqual({ top: 20, bottom: 15 });
    }
  });
  it('first, odd and even differ when regions target specific kinds', () => {
    const sources = furnitureSources(
      rdt({
        header: { height: 10, children: [] },
        regions: [
          { id: 'letterhead', slot: 'header', show: 'first', height: 40, gap: 0, children: [] },
          { id: 'evenMark', slot: 'footer', show: 'even', height: 25, gap: 0, children: [] },
        ],
      }),
    );
    const margins = marginsByKind(sources, new Map());
    expect(margins.first.top).toBe(40);
    expect(margins.odd.top).toBe(10);
    expect(margins.even.top).toBe(10);
    expect(margins.first.bottom).toBe(0);
    expect(margins.odd.bottom).toBe(0);
    expect(margins.even.bottom).toBe(25);
  });
  it('a "last" or "notLast" region reserves its height on every kind', () => {
    const sources = furnitureSources(
      rdt({
        regions: [
          { id: 'closing', slot: 'footer', show: 'last', height: 30, gap: 0, children: [] },
        ],
      }),
    );
    const margins = marginsByKind(sources, new Map());
    expect(margins.first.bottom).toBe(30);
    expect(margins.odd.bottom).toBe(30);
    expect(margins.even.bottom).toBe(30);
  });
  it('page 1 is also physically odd: a show "odd" region reserves on the first kind too', () => {
    const sources = furnitureSources(
      rdt({
        regions: [{ id: 'o', slot: 'footer', show: 'odd', height: 12, gap: 0, children: [] }],
      }),
    );
    const margins = marginsByKind(sources, new Map());
    expect(margins.first.bottom).toBe(12);
    expect(margins.odd.bottom).toBe(12);
    expect(margins.even.bottom).toBe(0);
  });
  it('resolves "auto" heights from the measured map', () => {
    const sources = furnitureSources(
      rdt({
        regions: [
          { id: 'sub', slot: 'subheader', show: 'all', height: 'auto', gap: 2, children: [] },
        ],
      }),
    );
    const unmeasured = marginsForKind(sources, 'even', new Map());
    expect(unmeasured.top).toBe(0);
    const measured = marginsForKind(sources, 'even', new Map([['sub', 18]]));
    expect(measured.top).toBe(20);
  });
  it('adds the gap only when the region is actually present', () => {
    const sources = furnitureSources(rdt({ header: { height: 20, children: [] } }));
    expect(marginsForKind(sources, 'even', new Map())).toEqual({ top: 20, bottom: 0 });
    const withSubheader = furnitureSources(
      rdt({
        header: { height: 20, children: [] },
        regions: [{ id: 's', slot: 'subheader', show: 'all', height: 8, gap: 3, children: [] }],
      }),
    );
    expect(marginsForKind(withSubheader, 'even', new Map())).toEqual({ top: 31, bottom: 0 });
  });
  it('clamps a hostile out of range height and gap defensively', () => {
    const sources = furnitureSources(
      rdt({
        regions: [{ id: 'h', slot: 'header', show: 'all', height: 99999, gap: -5, children: [] }],
      }),
    );
    expect(marginsForKind(sources, 'even', new Map())).toEqual({ top: 500, bottom: 0 });
  });
});

describe('tooTallKinds', () => {
  it('is empty when the body keeps at least 20mm on every kind', () => {
    const margins = {
      first: { top: 10, bottom: 10 },
      odd: { top: 10, bottom: 10 },
      even: { top: 10, bottom: 10 },
    };
    expect(tooTallKinds(BOX, margins)).toEqual([]);
  });
  it('names exactly the kinds whose body falls below 20mm', () => {
    const margins = {
      first: { top: 280, bottom: 0 },
      odd: { top: 10, bottom: 10 },
      even: { top: 10, bottom: 10 },
    };
    expect(tooTallKinds(BOX, margins)).toEqual(['first']);
  });
});

describe('oddEvenSelectors', () => {
  it('maps odd to :right and even to :left in a left to right document', () => {
    expect(oddEvenSelectors('ltr')).toEqual({ odd: ':right', even: ':left' });
  });
  it('maps odd to :left and even to :right in a right to left document', () => {
    expect(oddEvenSelectors('rtl')).toEqual({ odd: ':left', even: ':right' });
  });
});

describe('allShowWinners', () => {
  it('returns nothing for slots with no content', () => {
    expect(allShowWinners(rdt())).toEqual({});
  });
  it('picks the implicit header and footer when no regions compete', () => {
    const winners = allShowWinners(
      rdt({
        header: { height: 12, children: [textNode('h')] },
        footer: { height: 8, children: [textNode('f')] },
      }),
    );
    expect(winners.header).toMatchObject({ id: undefined, height: 12 });
    expect(winners.footer).toMatchObject({ id: undefined, height: 8 });
  });
  it('ignores non "all" regions and lets a later "all" region win over the implicit header', () => {
    const winners = allShowWinners(
      rdt({
        header: { height: 12, children: [textNode('h')] },
        regions: [
          {
            id: 'skip',
            slot: 'header',
            show: 'first',
            height: 50,
            gap: 0,
            children: [textNode('s')],
          },
          { id: 'win', slot: 'header', show: 'all', height: 30, gap: 1, children: [textNode('w')] },
        ],
      }),
    );
    expect(winners.header).toMatchObject({ id: 'win', height: 30, gap: 1 });
  });
});
