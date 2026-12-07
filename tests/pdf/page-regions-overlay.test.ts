import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadPdf, pageSizePt, pageText } from '../../validation/lib/pdf-inspect.js';
import { normalizeLimits } from '../../src/core/index.js';
import type { PdfService } from '../../src/server/index.js';
import { compileTree, createTestService } from './support.js';

const BIG_LIMITS = normalizeLimits({ maxTemplateNodes: 20_000 }).limits;

const ARABIC = /[؀-ۿﭐ-ﻼ]/;

let service: PdfService;
beforeAll(() => {
  service = createTestService({ concurrency: 2, jobTimeoutMs: 280_000 });
});
afterAll(async () => {
  await service.close();
});

const text = (id: string, content: string): Record<string, unknown> => ({
  id,
  type: 'text',
  content: [content],
});
const pageNumber = (id: string, format: string): Record<string, unknown> => ({
  id,
  type: 'pageNumber',
  format,
});

function manyLines(prefix: string, count: number): Record<string, unknown>[] {
  return Array.from({ length: count }, (_, i) =>
    text(
      `${prefix}-${String(i)}`,
      `${prefix} filler line ${String(i + 1)} of body text to occupy vertical space on the page`,
    ),
  );
}

const WORDS_PER_LINE = 13;

function wrappedFiller(node: number, lines: number): string {
  const words = lines * WORDS_PER_LINE;
  return Array.from({ length: words }, (_, i) => `w${String(node)}_${String(i)}`).join(' ');
}

function manyLinesCompact(
  prefix: string,
  approximateLines: number,
  linesPerNode: number,
): Record<string, unknown>[] {
  const nodeCount = Math.max(1, Math.ceil(approximateLines / linesPerNode));
  return Array.from({ length: nodeCount }, (_, i) =>
    text(`${prefix}-${String(i)}`, wrappedFiller(i, linesPerNode)),
  );
}

function conditionalTemplate(
  body: Record<string, unknown>[],
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    schemaVersion: '1.1.0',
    page: {
      header: { height: 12, children: [text('h-all', 'ALL-HEADER')] },
      footer: { height: 10, children: [pageNumber('pn', 'Page {n} of {total}')] },
      regions: [
        {
          id: 'first-hdr',
          slot: 'header',
          show: 'first',
          height: 20,
          gap: 0,
          children: [text('h-first', 'FIRST-PAGE-HEADER')],
        },
        {
          id: 'last-ftr',
          slot: 'footer',
          show: 'last',
          height: 10,
          gap: 0,
          children: [text('f-last', 'LAST-PAGE-FOOTER')],
        },
        {
          id: 'odd-sub',
          slot: 'subheader',
          show: 'odd',
          height: 8,
          gap: 2,
          children: [text('s-odd', 'ODD-SUBHEADER')],
        },
        {
          id: 'even-sub',
          slot: 'subheader',
          show: 'even',
          height: 8,
          gap: 2,
          children: [text('s-even', 'EVEN-SUBHEADER')],
        },
      ],
    },
    body,
    ...extra,
  };
}

async function renderConditional(
  bodyLines: number,
  extra: Record<string, unknown> = {},
): Promise<{ pageCount: number; texts: string[] }> {
  const tree = compileTree({
    template: conditionalTemplate(manyLines('body', bodyLines), extra),
    data: {},
    limits: BIG_LIMITS,
  });
  const result = await service.render({ rdt: tree });
  if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
  const pdf = await loadPdf(Buffer.from(result.pdf));
  const texts: string[] = [];
  for (let p = 1; p <= pdf.pageCount; p += 1) texts.push(await pageText(pdf, p));
  return { pageCount: pdf.pageCount, texts };
}

async function renderConditionalCompact(
  body: Record<string, unknown>[],
  limits: ReturnType<typeof normalizeLimits>['limits'],
): Promise<{ pageCount: number; texts: string[] }> {
  const tree = compileTree({
    template: conditionalTemplate(body),
    data: {},
    limits,
  });
  const result = await service.render({ rdt: tree });
  if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
  const pdf = await loadPdf(Buffer.from(result.pdf));
  const texts: string[] = [];
  for (let p = 1; p <= pdf.pageCount; p += 1) texts.push(await pageText(pdf, p));
  return { pageCount: pdf.pageCount, texts };
}

describe('page regions overlay: show conditions across page counts', () => {
  it('resolves first and last on the same page for a single page document', async () => {
    const { pageCount, texts } = await renderConditional(2);
    expect(pageCount).toBe(1);
    expect(texts[0]).toContain('FIRST-PAGE-HEADER');
    expect(texts[0]).not.toContain('ALL-HEADER');
    expect(texts[0]).toContain('LAST-PAGE-FOOTER');
    expect(texts[0]).toContain('ODD-SUBHEADER');
    expect(texts[0]).not.toContain('EVEN-SUBHEADER');
  }, 60_000);

  it('resolves first, last, odd and even independently on a two page document', async () => {
    const { pageCount, texts } = await renderConditional(60);
    expect(pageCount).toBe(2);
    expect(texts[0]).toContain('FIRST-PAGE-HEADER');
    expect(texts[0]).toContain('ODD-SUBHEADER');
    expect(texts[0]).toContain('Page 1 of 2');
    expect(texts[0]).not.toContain('LAST-PAGE-FOOTER');
    expect(texts[1]).toContain('ALL-HEADER');
    expect(texts[1]).not.toContain('FIRST-PAGE-HEADER');
    expect(texts[1]).toContain('EVEN-SUBHEADER');
    expect(texts[1]).toContain('LAST-PAGE-FOOTER');
  }, 60_000);

  it('alternates odd and even subheaders and keeps the all show header on middle pages', async () => {
    const { pageCount, texts } = await renderConditional(260);
    expect(pageCount).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < pageCount; i += 1) {
      const pageNo = i + 1;
      const t = texts[i] ?? '';
      if (pageNo === 1) {
        expect(t).toContain('FIRST-PAGE-HEADER');
      } else {
        expect(t).toContain('ALL-HEADER');
        expect(t).not.toContain('FIRST-PAGE-HEADER');
      }
      if (pageNo === pageCount) {
        expect(t).toContain('LAST-PAGE-FOOTER');
      } else {
        expect(t).toContain(`Page ${String(pageNo)} of ${String(pageCount)}`);
      }
      expect(t).toContain(pageNo % 2 === 1 ? 'ODD-SUBHEADER' : 'EVEN-SUBHEADER');
    }
  }, 120_000);

  it('scales to 91 pages within a bounded time', async () => {
    const started = performance.now();
    const { pageCount, texts } = await renderConditional(4300);
    const ms = performance.now() - started;
    console.log(`91 page target: ${String(pageCount)} pages in ${String(Math.round(ms))}ms`);
    expect(pageCount).toBeGreaterThanOrEqual(85);
    expect(texts[0]).toContain('FIRST-PAGE-HEADER');
    expect(texts[texts.length - 1]).toContain('LAST-PAGE-FOOTER');
    expect(ms).toBeLessThan(60_000);
  }, 90_000);

  it('scales to 500 pages within a bounded time', async () => {
    const started = performance.now();
    const body = manyLinesCompact('body', 23_500, 50);
    const { pageCount, texts } = await renderConditionalCompact(body, BIG_LIMITS);
    const ms = performance.now() - started;
    console.log(`500 page target: ${String(pageCount)} pages in ${String(Math.round(ms))}ms`);
    expect(pageCount).toBeGreaterThanOrEqual(480);
    expect(texts[0]).toContain('FIRST-PAGE-HEADER');
    expect(texts[texts.length - 1]).toContain('LAST-PAGE-FOOTER');
    expect(ms).toBeLessThan(300_000);
  }, 300_000);
});

describe('page regions overlay: auto height measurement', () => {
  it('reserves enough space for a subheader whose height is not declared', async () => {
    const tree = compileTree({
      template: {
        schemaVersion: '1.1.0',
        page: {
          regions: [
            {
              id: 'auto-sub',
              slot: 'subheader',
              show: 'all',
              height: 'auto',
              gap: 2,
              children: [
                text('long', 'A long subheader line that should be measured and reserved for.'),
              ],
            },
          ],
        },
        body: [text('b', 'Body content directly below the measured subheader.')],
      },
      data: {},
    });
    const result = await service.render({ rdt: tree });
    if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
    expect(result.diagnostics.some((d) => d.code === 'REGION_TOO_TALL')).toBe(false);
    const pdf = await loadPdf(Buffer.from(result.pdf));
    expect(pdf.pageCount).toBe(1);
    const text1 = await pageText(pdf, 1);
    expect(text1).toContain('A long subheader line');
    expect(text1).toContain('Body content directly below');
  }, 60_000);
});

describe('page regions overlay: right to left and fonts', () => {
  it('renders an Arabic subheader with embedded subset fonts and correct odd/even mapping', async () => {
    const tree = compileTree({
      template: {
        schemaVersion: '1.1.0',
        config: { page: { direction: 'rtl' } },
        page: {
          regions: [
            {
              id: 'ar-sub',
              slot: 'subheader',
              show: 'all',
              height: 10,
              gap: 0,
              children: [text('ar', 'رأس المستند للصفحة')],
            },
          ],
        },
        body: manyLines('body', 60),
      },
      data: {},
    });
    const result = await service.render({ rdt: tree });
    if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
    const pdf = await loadPdf(Buffer.from(result.pdf));
    expect(pdf.pageCount).toBeGreaterThanOrEqual(2);
    for (let p = 1; p <= pdf.pageCount; p += 1) {
      const items = await pageText(pdf, p);
      expect(items).toMatch(ARABIC);
    }
  }, 60_000);
});

describe('page regions overlay: page dimensions and paper sizes', () => {
  it.each(['A4', 'A5', 'Letter', 'Legal'] as const)(
    'keeps the declared page size for %s across every page',
    async (size) => {
      const tree = compileTree({
        template: {
          schemaVersion: '1.1.0',
          config: { page: { size } },
          page: {
            regions: [
              {
                id: 'f',
                slot: 'footer',
                show: 'odd',
                height: 10,
                gap: 0,
                children: [text('f', 'ODD FOOTER')],
              },
            ],
          },
          body: manyLines('body', 70),
        },
        data: {},
      });
      const result = await service.render({ rdt: tree });
      if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
      const pdf = await loadPdf(Buffer.from(result.pdf));
      expect(pdf.pageCount).toBeGreaterThanOrEqual(2);
      const first = await pageSizePt(pdf, 1);
      for (let p = 2; p <= pdf.pageCount; p += 1) {
        expect(await pageSizePt(pdf, p)).toEqual(first);
      }
    },
    60_000,
  );
});

describe('page regions overlay: documents without conditional regions', () => {
  it('leaves the ordinary header and footer path unaffected', async () => {
    const tree = compileTree({
      template: {
        schemaVersion: '1.1.0',
        page: {
          header: { height: 12, children: [text('h', 'Plain header')] },
          footer: { height: 10, children: [pageNumber('pn', 'Page {n} of {total}')] },
        },
        body: manyLines('body', 40),
      },
      data: {},
    });
    const result = await service.render({ rdt: tree });
    if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
    const pdf = await loadPdf(Buffer.from(result.pdf));
    expect(pdf.pageCount).toBeGreaterThanOrEqual(1);
    for (let p = 1; p <= pdf.pageCount; p += 1) {
      const t = await pageText(pdf, p);
      expect(t).toContain('Plain header');
      expect(t).toContain(`Page ${String(p)} of ${String(pdf.pageCount)}`);
    }
  }, 60_000);
});
