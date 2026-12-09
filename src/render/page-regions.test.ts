import { describe, expect, it } from 'vitest';
import { render } from './render.js';

const text = (id: string, content: string): Record<string, unknown> => ({
  kind: 'text',
  id,
  style: {},
  runs: [{ text: content, bound: false }],
});

function rdt(extra: Record<string, unknown> = {}, page: Record<string, unknown> = {}): unknown {
  const parsed: unknown = JSON.parse(
    JSON.stringify({
      rdtVersion: '1',
      page: {
        width: 210,
        height: 297,
        orientation: 'portrait',
        margins: [20, 15, 25, 10],
        direction: 'ltr',
        mode: 'flow',
        locale: 'en',
        ...page,
      },
      header: { height: 12, children: [text('h', 'Header text')] },
      footer: { height: 8, children: [text('f', 'Footer text')] },
      body: [text('b', 'Body text')],
      ...extra,
    }),
  );
  return parsed;
}

function region(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'r1',
    slot: 'header',
    show: 'first',
    height: 20,
    gap: 2,
    children: [text('rt', 'Region text')],
    ...overrides,
  };
}

describe('screen target with page regions', () => {
  it('renders a subheader region between the header and the body', () => {
    const result = render(rdt({ regions: [region({ slot: 'subheader', show: 'all' })] }), {
      target: 'screen',
    });
    expect(result.html).toContain('ds-subheader');
    expect(result.html).toContain('Region text');
    const headerIndex = result.html.indexOf('Header text');
    const subheaderIndex = result.html.indexOf('Region text');
    const bodyIndex = result.html.indexOf('Body text');
    expect(headerIndex).toBeLessThan(subheaderIndex);
    expect(subheaderIndex).toBeLessThan(bodyIndex);
  });
  it('resolves the region that matches the previewed page, not just page 1', () => {
    const template = rdt({
      regions: [
        region({
          id: 'first-only',
          slot: 'header',
          show: 'first',
          children: [text('fo', 'First only')],
        }),
        region({
          id: 'not-first',
          slot: 'header',
          show: 'notFirst',
          children: [text('nf', 'Not first')],
        }),
      ],
    });
    const page1 = render(template, { target: 'screen' });
    expect(page1.html).toContain('First only');
    expect(page1.html).not.toContain('Not first');
    const page2 = render(template, {
      target: 'screen',
      previewPage: { number: 2, total: 5 },
    });
    expect(page2.html).toContain('Not first');
    expect(page2.html).not.toContain('First only');
  });
  it('leaves documents without page.regions unaffected', () => {
    const plain = render(rdt(), { target: 'screen' });
    expect(plain.html).toContain('Header text');
    expect(plain.html).not.toContain('ds-subheader');
  });
});

describe('print target with page regions', () => {
  it('places a "first" region in flow at the top of the body', () => {
    const result = render(rdt({ regions: [region({ slot: 'header', show: 'first' })] }), {
      target: 'print',
    });
    expect(result.html).toContain('Region text');
    expect(result.diagnostics.some((d) => d.code === 'PAGE_RULE_UNSUPPORTED')).toBe(false);
  });
  it.each(['notFirst', 'last', 'notLast', 'odd', 'even'] as const)(
    'warns PAGE_RULE_UNSUPPORTED and drops the content for show "%s"',
    (show) => {
      const result = render(
        rdt({ regions: [region({ show, children: [text('x', 'Dropped')] })] }),
        {
          target: 'print',
        },
      );
      expect(result.html).not.toContain('Dropped');
      const warning = result.diagnostics.find((d) => d.code === 'PAGE_RULE_UNSUPPORTED');
      expect(warning).toBeDefined();
      expect(warning?.severity).toBe('warning');
      expect(warning?.path.startsWith('/page/regions/')).toBe(true);
    },
  );
  it('an "all" show custom region overrides the implicit header, last match wins', () => {
    const result = render(
      rdt({
        regions: [region({ slot: 'header', show: 'all', children: [text('x', 'Override')] })],
      }),
      { target: 'print' },
    );
    expect(result.html).toContain('Override');
    expect(result.html).not.toContain('Header text');
  });
});

describe('pdf target without an overlay (every region shows "all")', () => {
  it('stays on the simple template path and omits furniture', () => {
    const result = render(rdt(), { target: 'pdf' });
    expect(result.pdf?.furniture).toBeUndefined();
    expect(result.pdf?.headerTemplate).toBeDefined();
  });
  it('stacks an "all" show subheader under the header in the same template', () => {
    const result = render(
      rdt({ regions: [region({ slot: 'subheader', show: 'all', height: 10, gap: 3 })] }),
      { target: 'pdf' },
    );
    expect(result.pdf?.furniture).toBeUndefined();
    expect(result.pdf?.headerTemplate).toContain('Header text');
    expect(result.pdf?.headerTemplate).toContain('Region text');
    expect(result.pdf?.headerHeight).toBe(12 + 10 + 3);
  });
});

describe('pdf target with the overlay (a non "all" show is present)', () => {
  it('produces furniture for every region, including the implicit header and footer', () => {
    const result = render(rdt({ regions: [region()] }), { target: 'pdf' });
    expect(result.pdf?.headerTemplate).toBeUndefined();
    expect(result.pdf?.footerTemplate).toBeUndefined();
    const furniture = result.pdf?.furniture;
    expect(furniture).toBeDefined();
    const slots = furniture?.regions.map((r) => `${r.slot}:${r.id ?? 'implicit'}`).sort();
    expect(slots).toEqual(['footer:implicit', 'header:implicit', 'header:r1']);
    expect(furniture?.regions.find((r) => r.id === 'r1')?.html).toContain('Region text');
  });
  it('reports REGION_TOO_TALL when reserved regions leave less than 20mm of body on a kind', () => {
    const result = render(
      rdt(
        {
          header: { height: 280, children: [text('h', 'Header text')] },
          regions: [region({ height: 5 })],
        },
        { margins: [10, 10, 10, 10] },
      ),
      { target: 'pdf' },
    );
    expect(result.diagnostics.some((d) => d.code === 'REGION_TOO_TALL')).toBe(true);
  });
  it('lists auto height regions separately so the server knows what to measure', () => {
    const result = render(rdt({ regions: [region({ height: 'auto', show: 'all' })] }), {
      target: 'pdf',
    });
    expect(result.pdf?.furniture?.autoRegionIds).toEqual(['r1']);
  });
  it('uses the measured height for an auto region once supplied', () => {
    const base = rdt({
      header: undefined,
      regions: [region({ height: 'auto', show: 'all', gap: 0 })],
    });
    const unmeasured = render(base, { target: 'pdf' });
    const measured = render(base, {
      target: 'pdf',
      measuredRegionHeights: new Map([['r1', 25]]),
    });
    expect((measured.pdf?.margins.top ?? 0) - (unmeasured.pdf?.margins.top ?? 0)).toBeCloseTo(
      25,
      5,
    );
  });
  it('emits page number and total pages markers for the server to substitute', () => {
    const result = render(
      rdt({
        regions: [
          region({
            children: [{ kind: 'pageNumber', id: 'pn', style: {}, format: 'Page {n} of {total}' }],
          }),
        ],
      }),
      { target: 'pdf' },
    );
    const furnitureRegion = result.pdf?.furniture?.regions.find((r) => r.id === 'r1');
    expect(furnitureRegion?.html).toContain(
      'Page <span class="ds-furniture-n"></span> of <span class="ds-furniture-total"></span>',
    );
  });
  it('carries a non-decimal counterStyle into the furniture marker', () => {
    const result = render(
      rdt({
        regions: [
          region({
            children: [
              {
                kind: 'pageNumber',
                id: 'pn',
                style: {},
                format: 'Page {n} of {total}',
                counterStyle: 'upperRoman',
              },
            ],
          }),
        ],
      }),
      { target: 'pdf' },
    );
    const furnitureRegion = result.pdf?.furniture?.regions.find((r) => r.id === 'r1');
    expect(furnitureRegion?.html).toContain(
      'Page <span class="ds-furniture-n" data-style="upperRoman"></span> of <span class="ds-furniture-total" data-style="upperRoman"></span>',
    );
  });
  it('forces the furniture overlay for a non-decimal page number even with no page.regions at all', () => {
    const decimalDoc = rdt({
      header: {
        height: 12,
        children: [{ kind: 'pageNumber', id: 'pn', style: {}, format: '{n}' }],
      },
    });
    expect(render(decimalDoc, { target: 'pdf' }).pdf?.furniture).toBeUndefined();
    const romanDoc = rdt({
      header: {
        height: 12,
        children: [
          { kind: 'pageNumber', id: 'pn', style: {}, format: '{n}', counterStyle: 'lowerRoman' },
        ],
      },
    });
    const result = render(romanDoc, { target: 'pdf' });
    expect(result.pdf?.furniture).not.toBeUndefined();
    const headerRegion = result.pdf?.furniture?.regions.find((r) => r.slot === 'header');
    expect(headerRegion?.html).toContain('data-style="lowerRoman"');
  });
  it('maps odd and even to the right CSS page selectors for the document direction', () => {
    const ltr = render(rdt({ regions: [region({ show: 'odd' })] }), { target: 'pdf' });
    expect(ltr.html).toContain('@page :right{');
    const rtl = render(rdt({ regions: [region({ show: 'odd' })] }, { direction: 'rtl' }), {
      target: 'pdf',
    });
    expect(rtl.html).toContain('@page :left{');
  });
  it('needs no dependency beyond what the render module already imports', () => {
    expect(() => render(rdt({ regions: [region()] }), { target: 'pdf' })).not.toThrow();
  });
});
