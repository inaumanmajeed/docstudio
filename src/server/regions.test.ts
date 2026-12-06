import { describe, expect, it } from 'vitest';
import type { PdfLayout } from '../render/index.js';
import { regionDiagnostics, regionMeasureScript } from './regions.js';

const PX_PER_MM = 96 / 25.4;

function layout(overrides: Partial<PdfLayout> = {}): PdfLayout {
  return {
    width: 210,
    height: 297,
    margins: { top: 32, right: 15, bottom: 33, left: 10 },
    headerTemplate: '<style></style><div class="ds-tpl">h</div>',
    footerTemplate: '<style></style><div class="ds-tpl">f</div>',
    headerHeight: 12,
    footerHeight: 8,
    fonts: [],
    furniture: undefined,
    ...overrides,
  };
}

describe('region measurement script', () => {
  it('is absent when there is no header or footer template', () => {
    expect(
      regionMeasureScript(layout({ headerTemplate: undefined, footerTemplate: undefined })),
    ).toBeUndefined();
  });

  it('embeds both templates as inert string literals at the page width', () => {
    const hostile = '</script><b>"quote"   line</b>';
    const script = regionMeasureScript(layout({ headerTemplate: hostile }));
    expect(script).toContain('width:210mm');
    expect(script).toContain(JSON.stringify(hostile));
    expect(script).toContain('null');
  });
});

describe('region overflow diagnostics', () => {
  it('reports a header and a footer taller than their declared heights', () => {
    const found = regionDiagnostics(layout(), [30 * PX_PER_MM, 20 * PX_PER_MM]);
    expect(found.map((d) => `${d.code}@${d.path}:${d.severity}`)).toEqual([
      'REGION_OVERFLOW@/page/header:warning',
      'REGION_OVERFLOW@/page/footer:warning',
    ]);
    expect(found[0]?.message).toContain('30.0 mm');
    expect(found[0]?.message).toContain('12 mm');
  });

  it('accepts content that fits, within half a millimetre', () => {
    expect(regionDiagnostics(layout(), [12 * PX_PER_MM, 8.4 * PX_PER_MM])).toEqual([]);
    expect(regionDiagnostics(layout(), [12.6 * PX_PER_MM, 0])).toHaveLength(1);
  });

  it('ignores a missing, null or malformed measurement', () => {
    for (const measured of [undefined, null, true, 'x', [], [null, null], [Number.NaN, Infinity]]) {
      expect(regionDiagnostics(layout(), measured)).toEqual([]);
    }
  });

  it('ignores a region without a declared height', () => {
    expect(regionDiagnostics(layout({ headerHeight: undefined }), [500 * PX_PER_MM, 0])).toEqual(
      [],
    );
  });
});
