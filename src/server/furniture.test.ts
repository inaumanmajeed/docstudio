import { describe, expect, it } from 'vitest';
import type { Rdt } from '../core/index.js';
import type { PdfFurnitureLayout } from '../render/index.js';
import {
  buildFurnitureDocument,
  furnitureMeasureScript,
  parseFurnitureMeasurements,
} from './furniture.js';

const PAGE: Rdt['page'] = {
  width: 210,
  height: 297,
  orientation: 'portrait',
  margins: [20, 15, 25, 10],
  direction: 'ltr',
  mode: 'flow',
  locale: 'en',
};

function rdt(overrides: Partial<Rdt> = {}): Rdt {
  return { rdtVersion: '1', page: PAGE, body: [], ...overrides };
}

function furniture(overrides: Partial<PdfFurnitureLayout> = {}): PdfFurnitureLayout {
  return { regions: [], autoRegionIds: [], ...overrides };
}

describe('furnitureMeasureScript', () => {
  it('returns undefined when nothing needs measuring', () => {
    expect(furnitureMeasureScript(furniture(), 180)).toBeUndefined();
  });
  it('includes only the regions named in autoRegionIds, by id, with their style for accurate measurement', () => {
    const layout = furniture({
      regions: [
        {
          id: 'a',
          slot: 'header',
          show: 'all',
          height: 'auto',
          gap: 0,
          style: '<style>.ds-tpl{font-family:X}</style>',
          html: '<div class="ds-tpl">a</div>',
        },
        {
          id: 'b',
          slot: 'footer',
          show: 'all',
          height: 10,
          gap: 0,
          style: '',
          html: '<div class="ds-tpl">b</div>',
        },
      ],
      autoRegionIds: ['a'],
    });
    const script = furnitureMeasureScript(layout, 180);
    expect(script).toBeDefined();
    expect(script).toContain('"a"');
    expect(script).toContain('ds-tpl\\">a</div>');
    expect(script).toContain('font-family:X');
    expect(script).not.toContain('ds-tpl\\">b</div>');
    expect(script).toContain('180mm');
  });
});

describe('parseFurnitureMeasurements', () => {
  it('returns an empty map for a non array result', () => {
    expect(parseFurnitureMeasurements(null).size).toBe(0);
    expect(parseFurnitureMeasurements(undefined).size).toBe(0);
    expect(parseFurnitureMeasurements('x').size).toBe(0);
  });
  it('converts pixels to millimetres', () => {
    const map = parseFurnitureMeasurements([['a', 96]]);
    expect(map.get('a')).toBeCloseTo(25.4, 5);
  });
  it('ignores malformed entries but keeps the well formed ones', () => {
    const map = parseFurnitureMeasurements([
      ['a', 96],
      ['b', null],
      'not-a-pair',
      [1, 2],
      ['c', 'not-a-number'],
    ]);
    expect([...map.keys()]).toEqual(['a']);
  });
  it('clamps a negative measurement to zero', () => {
    const map = parseFurnitureMeasurements([['a', -50]]);
    expect(map.get('a')).toBe(0);
  });
});

describe('buildFurnitureDocument', () => {
  const headerFooterRdt = rdt({
    header: { height: 12, children: [] },
    footer: { height: 8, children: [] },
  });
  const headerFooterFurniture = furniture({
    regions: [
      {
        id: undefined,
        slot: 'header',
        show: 'all',
        height: 12,
        gap: 0,
        style: '',
        html: '<div class="ds-tpl">H</div>',
      },
      {
        id: undefined,
        slot: 'footer',
        show: 'all',
        height: 8,
        gap: 0,
        style: '',
        html: '<div class="ds-tpl">F</div>',
      },
    ],
  });

  it('produces one sheet per page', () => {
    const html = buildFurnitureDocument(headerFooterRdt, headerFooterFurniture, 3, new Map());
    expect([...html.matchAll(/class="ds-sheet"/g)]).toHaveLength(3);
  });

  it('positions the header at the base top margin and the footer at the base bottom margin', () => {
    const html = buildFurnitureDocument(headerFooterRdt, headerFooterFurniture, 1, new Map());
    expect(html).toContain('top:20mm;left:10mm;right:15mm;height:12mm');
    expect(html).toContain('bottom:25mm;left:10mm;right:15mm;height:8mm');
  });

  it('only shows the subheader on pages it matches ("notFirst")', () => {
    const tree = rdt({
      regions: [
        { id: 'sub', slot: 'subheader', show: 'notFirst', height: 6, gap: 2, children: [] },
      ],
    });
    const layout = furniture({
      regions: [
        {
          id: 'sub',
          slot: 'subheader',
          show: 'notFirst',
          height: 6,
          gap: 2,
          style: '',
          html: '<div class="ds-tpl">S</div>',
        },
      ],
    });
    const html = buildFurnitureDocument(tree, layout, 2, new Map());
    const sheets = html.split('<section class="ds-sheet">').slice(1);
    expect(sheets[0]).not.toContain('>S</div>');
    expect(sheets[1]).toContain('>S</div>');
  });

  it('positions the subheader below the header using the header height and gap', () => {
    const tree = rdt({
      regions: [
        { id: 'hdr', slot: 'header', show: 'all', height: 12, gap: 3, children: [] },
        { id: 'sub', slot: 'subheader', show: 'all', height: 6, gap: 0, children: [] },
      ],
    });
    const withGap = furniture({
      regions: [
        {
          id: 'hdr',
          slot: 'header',
          show: 'all',
          height: 12,
          gap: 3,
          style: '',
          html: '<div class="ds-tpl">H</div>',
        },
        {
          id: 'sub',
          slot: 'subheader',
          show: 'all',
          height: 6,
          gap: 0,
          style: '',
          html: '<div class="ds-tpl">S</div>',
        },
      ],
    });
    const html = buildFurnitureDocument(tree, withGap, 1, new Map());
    expect(html).toContain('top:35mm;left:10mm;right:15mm;height:6mm');
  });

  it('substitutes page number and total page markers per page', () => {
    const tree = rdt({ footer: { height: 8, children: [] } });
    const withPageNumber = furniture({
      regions: [
        {
          id: undefined,
          slot: 'footer',
          show: 'all',
          height: 8,
          gap: 0,
          style: '',
          html: '<div class="ds-tpl">Page <span class="ds-furniture-n"></span> of <span class="ds-furniture-total"></span></div>',
        },
      ],
    });
    const html = buildFurnitureDocument(tree, withPageNumber, 2, new Map());
    const sheets = html.split('<section class="ds-sheet">').slice(1);
    expect(sheets[0]).toContain('Page 1 of 2');
    expect(sheets[1]).toContain('Page 2 of 2');
  });

  it('substitutes a styled marker with the matching counter style, per page', () => {
    const tree = rdt({ footer: { height: 8, children: [] } });
    const withStyledPageNumber = furniture({
      regions: [
        {
          id: undefined,
          slot: 'footer',
          show: 'all',
          height: 8,
          gap: 0,
          style: '',
          html: '<div class="ds-tpl">Page <span class="ds-furniture-n" data-style="upperRoman"></span> of <span class="ds-furniture-total" data-style="upperRoman"></span></div>',
        },
      ],
    });
    const html = buildFurnitureDocument(tree, withStyledPageNumber, 4, new Map());
    const sheets = html.split('<section class="ds-sheet">').slice(1);
    expect(sheets[0]).toContain('Page I of IV');
    expect(sheets[3]).toContain('Page IV of IV');
  });

  it('resolves an auto height region from the measured map', () => {
    const tree = rdt({
      regions: [
        { id: 'sub', slot: 'subheader', show: 'all', height: 'auto', gap: 0, children: [] },
      ],
    });
    const auto = furniture({
      regions: [
        {
          id: 'sub',
          slot: 'subheader',
          show: 'all',
          height: 'auto',
          gap: 0,
          style: '',
          html: '<div class="ds-tpl">S</div>',
        },
      ],
      autoRegionIds: ['sub'],
    });
    const html = buildFurnitureDocument(tree, auto, 1, new Map([['sub', 18]]));
    expect(html).toContain('top:20mm;left:10mm;right:15mm;height:18mm');
  });

  it('omits a slot entirely when nothing resolves for it', () => {
    const tree = rdt({ header: { height: 12, children: [] } });
    const headerOnly = furniture({
      regions: [
        {
          id: undefined,
          slot: 'header',
          show: 'all',
          height: 12,
          gap: 0,
          style: '',
          html: '<div class="ds-tpl">H</div>',
        },
      ],
    });
    const html = buildFurnitureDocument(tree, headerOnly, 1, new Map());
    expect(html).not.toContain('bottom:');
  });

  it('sizes the page css to the document page dimensions', () => {
    const html = buildFurnitureDocument(rdt(), furniture(), 1, new Map());
    expect(html).toContain('@page{size:210mm 297mm;margin:0}');
    expect(html).toContain('width:210mm;height:297mm');
  });

  it('writes each region style once in the head, regardless of how many pages it appears on', () => {
    const tree = rdt({ header: { height: 12, children: [] } });
    const withStyle = furniture({
      regions: [
        {
          id: undefined,
          slot: 'header',
          show: 'all',
          height: 12,
          gap: 0,
          style: '<style>.ds-r0{color:red}</style>',
          html: '<div class="ds-tpl ds-r0">H</div>',
        },
      ],
    });
    const html = buildFurnitureDocument(tree, withStyle, 50, new Map());
    expect([...html.matchAll(/\.ds-r0\{color:red\}/g)]).toHaveLength(1);
    expect([...html.matchAll(/class="ds-tpl ds-r0"/g)]).toHaveLength(50);
  });
});
