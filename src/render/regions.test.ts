import { describe, expect, it } from 'vitest';
import type { CounterStyle, RdtNode } from '../core/index.js';
import {
  allShowWinners,
  fallbackMargins,
  needsRegionOverlay,
  oddEvenSelectors,
} from './regions.js';

const textNode = (id: string): RdtNode => ({
  id,
  kind: 'text',
  style: {},
  runs: [{ text: id, bound: false }],
});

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
  const pageNumber = (counterStyle?: CounterStyle): RdtNode => ({
    id: 'p',
    kind: 'pageNumber',
    style: {},
    ...(counterStyle === undefined ? {} : { counterStyle }),
  });
  it('is false for a plain header or footer with a decimal (or absent) page number', () => {
    expect(needsRegionOverlay(rdt({ header: { height: 10, children: [pageNumber()] } }))).toBe(
      false,
    );
    expect(
      needsRegionOverlay(rdt({ footer: { height: 10, children: [pageNumber('decimal')] } })),
    ).toBe(false);
  });
  it('is true for a plain header or footer with a non-decimal page number, with no page.regions at all', () => {
    expect(
      needsRegionOverlay(rdt({ header: { height: 10, children: [pageNumber('lowerRoman')] } })),
    ).toBe(true);
    expect(
      needsRegionOverlay(rdt({ footer: { height: 10, children: [pageNumber('upperAlpha')] } })),
    ).toBe(true);
  });
  it('is true for a non-decimal page number nested inside a container', () => {
    const nested: RdtNode = {
      id: 'row',
      kind: 'row',
      style: {},
      children: [{ id: 'stack', kind: 'stack', style: {}, children: [pageNumber('upperRoman')] }],
    };
    expect(needsRegionOverlay(rdt({ header: { height: 10, children: [nested] } }))).toBe(true);
  });
  it('is true for a non-decimal page number inside a page.regions entry', () => {
    expect(
      needsRegionOverlay(
        rdt({
          regions: [
            {
              id: 'r',
              slot: 'footer',
              show: 'all',
              height: 10,
              gap: 0,
              children: [pageNumber('lowerAlpha')],
            },
          ],
        }),
      ),
    ).toBe(true);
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
  it('resolves an "all" show region with an "auto" height from the measured map', () => {
    const template = rdt({
      regions: [
        { id: 'sub', slot: 'subheader', show: 'all', height: 'auto', gap: 0, children: [] },
      ],
    });
    expect(allShowWinners(template).subheader).toMatchObject({ height: 0 });
    expect(allShowWinners(template, new Map([['sub', 18]])).subheader).toMatchObject({
      height: 18,
    });
  });
});

describe('fallbackMargins', () => {
  it('reserves nothing when nothing won a slot', () => {
    expect(fallbackMargins(allShowWinners(rdt()))).toEqual({ top: 0, bottom: 0 });
  });
  it('sums header and subheader for the top, footer alone for the bottom', () => {
    const winners = allShowWinners(
      rdt({
        header: { height: 20, children: [] },
        footer: { height: 15, children: [] },
        regions: [{ id: 's', slot: 'subheader', show: 'all', height: 8, gap: 3, children: [] }],
      }),
    );
    expect(fallbackMargins(winners)).toEqual({ top: 20 + 8 + 3, bottom: 15 });
  });
  it('adds no gap when the region that would carry it is absent', () => {
    const winners = allShowWinners(rdt({ header: { height: 20, children: [] } }));
    expect(fallbackMargins(winners)).toEqual({ top: 20, bottom: 0 });
  });
});
