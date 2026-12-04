import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadPdf, rasterize } from '../../validation/lib/pdf-inspect.js';
import type { PdfService } from '../../src/server/index.js';
import { compileTree, createTestService } from './support.js';

const DPI = 150;
const A4_HEIGHT_MM = 297;
const TOLERANCE_MM = 0.35;

let service: PdfService;
beforeAll(() => {
  service = createTestService({ concurrency: 2 });
});
afterAll(async () => {
  await service.close();
});

const rect = (id: string, fill: string, height: number): Record<string, unknown> => ({
  id,
  type: 'shape',
  shape: 'rect',
  fill,
  width: 30,
  height,
});

interface Geometry {
  readonly headerTop: number;
  readonly headerBottom: number;
  readonly bodyTop: number;
  readonly footerTop: number;
  readonly footerBottom: number;
}

type Rgba = (red: number, green: number, blue: number) => boolean;

const black: Rgba = (r, g, b) => r < 40 && g < 40 && b < 40;
const red: Rgba = (r, g, b) => r > 200 && g < 60 && b < 60;
const blue: Rgba = (r, g, b) => r < 60 && g < 60 && b > 200;

async function geometry(
  margin: number,
  headerHeight: number,
  headerBlock: number,
  footerHeight: number,
  footerBlock: number,
  page: Record<string, unknown> = {},
): Promise<Geometry & { readonly pageHeight: number }> {
  const tree = compileTree({
    template: {
      schemaVersion: '1.0.0',
      config: { page: { size: 'A4', margins: margin, ...page } },
      page: {
        header: { height: headerHeight, children: [rect('hb', '#000000', headerBlock)] },
        footer: { height: footerHeight, children: [rect('fb', '#0000ff', footerBlock)] },
      },
      body: [rect('bb', '#ff0000', 10)],
    },
    data: {},
  });
  const result = await service.render({ rdt: tree, options: {} });
  if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
  const pdf = await loadPdf(Buffer.from(result.pdf));
  const raster = await rasterize(pdf, 1, DPI);
  const mm = (row: number): number => (row / DPI) * 25.4;
  const rows = (match: Rgba): readonly [number, number] => {
    let first = -1;
    let last = -1;
    for (let y = 0; y < raster.height; y += 1) {
      for (let x = 0; x < raster.width; x += 4) {
        const at = (y * raster.width + x) * 4;
        if (match(raster.rgba[at] ?? 255, raster.rgba[at + 1] ?? 255, raster.rgba[at + 2] ?? 255)) {
          if (first === -1) first = y;
          last = y + 1;
          break;
        }
      }
    }
    return [first, last];
  };
  const [headerFirst, headerLast] = rows(black);
  const [bodyFirst] = rows(red);
  const [footerFirst, footerLast] = rows(blue);
  return {
    pageHeight: mm(raster.height),
    headerTop: mm(headerFirst),
    headerBottom: mm(headerLast),
    bodyTop: mm(bodyFirst),
    footerTop: mm(footerFirst),
    footerBottom: mm(footerLast),
  };
}

describe('page furniture geometry in the PDF', () => {
  it.each([8.5, 15, 20])(
    'starts the header at the top margin of %s mm',
    async (margin) => {
      const g = await geometry(margin, 20, 12, 20, 12);
      expect(Math.abs(g.headerTop - margin)).toBeLessThan(TOLERANCE_MM);
      expect(g.headerBottom).toBeLessThanOrEqual(g.bodyTop + 0.1);
    },
    60_000,
  );

  it.each([8.5, 15, 20])(
    'ends the footer at the bottom margin of %s mm',
    async (margin) => {
      const g = await geometry(margin, 20, 12, 20, 12);
      expect(Math.abs(g.footerBottom - (A4_HEIGHT_MM - margin))).toBeLessThan(TOLERANCE_MM);
      expect(g.footerTop).toBeGreaterThanOrEqual(g.bodyTop + 10 - 0.1);
    },
    60_000,
  );

  it.each([
    { size: 'A5' },
    { size: 'Letter' },
    { size: 'A3' },
    { size: 'A4', orientation: 'landscape' },
  ])(
    'places header and footer at the margins for page %j',
    async (page) => {
      const g = await geometry(15, 20, 12, 20, 12, page);
      expect(Math.abs(g.headerTop - 15)).toBeLessThan(TOLERANCE_MM);
      expect(Math.abs(g.footerBottom - (g.pageHeight - 15))).toBeLessThan(TOLERANCE_MM);
      expect(g.headerBottom).toBeLessThanOrEqual(g.bodyTop + 0.1);
    },
    60_000,
  );

  it('never lets a header that fills its height overlap the body', async () => {
    const g = await geometry(15, 20, 20, 20, 20);
    expect(g.headerBottom).toBeLessThanOrEqual(g.bodyTop + 0.1);
    expect(Math.abs(g.bodyTop - 35)).toBeLessThan(TOLERANCE_MM);
  }, 60_000);

  it('keeps header and footer clear of the body when the margin is smaller than the browser inset', async () => {
    const g = await geometry(3, 20, 20, 20, 20);
    expect(g.headerBottom).toBeLessThanOrEqual(g.bodyTop + 0.1);
    expect(g.headerTop).toBeGreaterThanOrEqual(3 - TOLERANCE_MM);
    expect(g.footerBottom).toBeLessThanOrEqual(A4_HEIGHT_MM - 3 + TOLERANCE_MM);
  }, 60_000);
});

describe('overflow of header and footer content', () => {
  async function diagnosticsOf(headerBlock: number, footerBlock: number) {
    const tree = compileTree({
      template: {
        schemaVersion: '1.0.0',
        page: {
          header: { height: 10, children: [rect('hb', '#000000', headerBlock)] },
          footer: { height: 10, children: [rect('fb', '#0000ff', footerBlock)] },
        },
        body: [rect('bb', '#ff0000', 10)],
      },
      data: {},
    });
    const result = await service.render({ rdt: tree, options: {} });
    if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
    return result.diagnostics.map((d) => `${d.code}@${d.path}`);
  }

  it('warns for a header and a footer taller than their heights', async () => {
    expect(await diagnosticsOf(30, 25)).toEqual([
      'REGION_OVERFLOW@/page/header',
      'REGION_OVERFLOW@/page/footer',
    ]);
  }, 60_000);

  it('warns only for the region that overflows', async () => {
    expect(await diagnosticsOf(30, 10)).toEqual(['REGION_OVERFLOW@/page/header']);
    expect(await diagnosticsOf(10, 30)).toEqual(['REGION_OVERFLOW@/page/footer']);
  }, 60_000);

  it('does not warn when the content fits exactly', async () => {
    expect(await diagnosticsOf(10, 10)).toEqual([]);
  }, 60_000);
});
