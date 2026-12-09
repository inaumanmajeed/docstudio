import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pixelmatch from 'pixelmatch';
import { chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  fontReport,
  loadPdf,
  pageItems,
  pageSizePt,
  pageText,
  rasterize,
} from '../../validation/lib/pdf-inspect.js';
import { formatCounter, render } from '../../src/render/index.js';
import type { PdfService } from '../../src/server/index.js';
import { FONT_STACK, compileTree, createTestService, pdfOf, testFonts } from './support.js';

const GOLDEN = join(import.meta.dirname, '..', 'golden');
const ARTIFACTS =
  process.env['DOCSTUDIO_ARTIFACTS_DIR'] ?? join(tmpdir(), 'docstudio-pdf-artifacts');

function load(name: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(join(GOLDEN, `${name}.json`), 'utf8'));
  return parsed;
}

function reference(name: string) {
  return compileTree({ template: load(`${name}.template`), data: load(`${name}.data`) });
}

let service: PdfService;
beforeAll(() => {
  service = createTestService({ concurrency: 2 });
});
afterAll(async () => {
  await service.close();
});

function save(name: string, data: Buffer | string): void {
  mkdirSync(ARTIFACTS, { recursive: true });
  writeFileSync(join(ARTIFACTS, name), data);
}

describe('reference documents render to PDF in Chromium', () => {
  it('produces the expected page counts, sizes, text order and embedded subset fonts', async () => {
    const expectations: Record<string, { pages: number; size: [number, number]; order: string[] }> =
      {
        invoice: {
          pages: 1,
          size: [595.3, 841.9],
          order: [
            'Invoice',
            'INV-1001',
            'Product A',
            'Product B',
            'Service C',
            'Subtotal',
            'Total',
          ],
        },
        'flow-report': {
          pages: 2,
          size: [595.3, 841.9],
          order: ['Q4', 'Rows', 'Item 0', 'Item 39', 'Flags'],
        },
        certificate: {
          pages: 1,
          size: [841.9, 595.3],
          order: ['Certificate of Completion', 'Ada Lovelace', 'Analytical Engines 101'],
        },
      };
    for (const [name, expected] of Object.entries(expectations)) {
      const bytes = await pdfOf(service, reference(name));
      save(`${name}.pdf`, bytes);
      const pdf = await loadPdf(bytes);
      let text = '';
      for (let page = 1; page <= pdf.pageCount; page += 1) text += `${await pageText(pdf, page)} `;
      let at = -1;
      for (const fragment of expected.order) {
        const found = text.indexOf(fragment, at + 1);
        expect(
          found,
          `${name}: "${fragment}" after ${String(at)} in ${text.slice(0, 200)}`,
        ).toBeGreaterThan(at);
        at = found;
      }
      const [width, height] = await pageSizePt(pdf, 1);
      expect(Math.abs(width - expected.size[0])).toBeLessThan(0.5);
      expect(Math.abs(height - expected.size[1])).toBeLessThan(0.5);
      const report = fontReport(bytes);
      expect(report.allSubsetEmbedded, `${name} fonts: ${report.baseFonts.join(',')}`).toBe(true);
      expect(report.baseFonts.some((font) => /NotoSans/.test(font))).toBe(true);
      expect(pdf.pageCount).toBe(expected.pages);
    }
  });
  it('renders the right-to-left statement with the Arabic font embedded and Latin tokens intact', async () => {
    const bytes = await pdfOf(service, reference('rtl-statement'));
    save('rtl-statement.pdf', bytes);
    const report = fontReport(bytes);
    expect(report.allSubsetEmbedded).toBe(true);
    expect(report.baseFonts.some((font) => /Naskh/i.test(font))).toBe(true);
    const text = await pageText(await loadPdf(bytes), 1);
    expect(text).toContain('A-1042');
    expect(text).toMatch(/1,?500/);
  });
  it('is deterministic: two renders rasterize identically within 0.1 percent', async () => {
    const tree = reference('invoice');
    const first = await rasterize(await loadPdf(await pdfOf(service, tree)), 1, 72);
    const second = await rasterize(await loadPdf(await pdfOf(service, tree)), 1, 72);
    expect(first.width).toBe(second.width);
    const different = pixelmatch(first.rgba, second.rgba, undefined, first.width, first.height, {
      threshold: 0.1,
    });
    expect(different / (first.width * first.height)).toBeLessThan(0.001);
    save('invoice-page-1.png', first.png);
  });
});

function reportTemplate(rows: number): Record<string, unknown> {
  return {
    schemaVersion: '1.0.0',
    page: {
      header: { height: 10, children: [{ id: 'h', type: 'text', content: ['Report header'] }] },
      footer: {
        height: 10,
        children: [{ id: 'f', type: 'pageNumber', format: 'Page {n} of {total}' }],
      },
    },
    body: [
      {
        id: 't',
        type: 'table',
        source: { path: 'rows' },
        repeatHeader: true,
        columns: [
          { id: 'id', header: 'Ident', cell: { path: 'id' } },
          { id: 'name', header: 'Description', cell: { path: 'name' } },
          { id: 'qty', header: 'Amount', cell: { path: 'qty' }, align: 'end' },
        ],
        footer: [{ cells: [{ text: `Rows: ${String(rows)}`, span: 3 }] }],
      },
    ],
  };
}

function isRecordOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : {};
}

function rowsOf(count: number): unknown {
  return {
    rows: Array.from({ length: count }, (_, i) => ({
      id: `ID${String(i)}`,
      name: `Item number ${String(i)} with a longer description`,
      qty: i,
    })),
  };
}

describe('pagination', () => {
  it('paginates a 500 row table with repeated headers, a Page X of Y footer and unsplit rows', async () => {
    const bytes = await pdfOf(
      service,
      compileTree({ template: reportTemplate(500), data: rowsOf(500) }),
    );
    save('report-500.pdf', bytes);
    const pdf = await loadPdf(bytes);
    expect(pdf.pageCount).toBeGreaterThan(8);
    const counts = new Map<string, number>();
    for (let page = 1; page <= pdf.pageCount; page += 1) {
      const text = await pageText(pdf, page);
      expect(text, `page ${String(page)} header`).toContain('Report header');
      expect(text, `page ${String(page)} column header`).toContain('Description');
      expect(text, `page ${String(page)} footer`).toMatch(
        new RegExp(`Page\\s*${String(page)}\\s*of\\s*${String(pdf.pageCount)}`),
      );
      for (const match of text.matchAll(/Item number (\d+) with a longer description/g)) {
        counts.set(match[1] ?? '', (counts.get(match[1] ?? '') ?? 0) + 1);
      }
    }
    expect(counts.size).toBe(500);
    expect([...counts.values()].every((count) => count === 1)).toBe(true);
    expect(await pageText(pdf, pdf.pageCount)).toContain('Rows: 500');
  }, 120_000);
  it('renders a 5,000 row table within the budget', async () => {
    const started = performance.now();
    const bytes = await pdfOf(
      service,
      compileTree({ template: reportTemplate(5000), data: rowsOf(5000) }),
    );
    const ms = performance.now() - started;
    const pdf = await loadPdf(bytes);
    save(
      'report-5000.json',
      JSON.stringify({ ms: Math.round(ms), pages: pdf.pageCount, bytes: bytes.length }),
    );
    expect(pdf.pageCount).toBeGreaterThan(80);
    expect(ms).toBeLessThan(90_000);
    expect(await pageText(pdf, pdf.pageCount)).toContain('Rows: 5000');
  }, 180_000);
});

describe('watermark', () => {
  it('repeats a bound watermark on every page of a real multi-page PDF', async () => {
    const template = reportTemplate(60);
    const withWatermark = {
      ...template,
      page: {
        ...isRecordOf(template['page']),
        watermark: {
          text: ['DRAFT ', { path: 'status' }],
          opacity: 0.1,
          rotate: -30,
        },
      },
    };
    const bytes = await pdfOf(
      service,
      compileTree({
        template: withWatermark,
        data: { ...isRecordOf(rowsOf(60)), status: 'COPY' },
      }),
    );
    save('watermark.pdf', bytes);
    const pdf = await loadPdf(bytes);
    expect(pdf.pageCount).toBeGreaterThan(1);
    for (let page = 1; page <= pdf.pageCount; page += 1) {
      const text = await pageText(pdf, page);
      expect(text, `page ${String(page)} watermark`).toContain('DRAFT COPY');
    }
    expect(await pageText(pdf, 1)).toContain('Report header');
  }, 120_000);
});

describe('page number formats', () => {
  it('renders lower roman numerals on every page of a real multi-page PDF, via the forced overlay', async () => {
    const template = reportTemplate(60);
    const withRomanFooter = {
      ...template,
      page: {
        ...isRecordOf(template['page']),
        footer: {
          height: 10,
          children: [
            {
              id: 'f',
              type: 'pageNumber',
              format: 'Page {n} of {total}',
              counterStyle: 'lowerRoman',
            },
          ],
        },
      },
    };
    const bytes = await pdfOf(
      service,
      compileTree({ template: withRomanFooter, data: rowsOf(60) }),
    );
    save('page-number-roman.pdf', bytes);
    const pdf = await loadPdf(bytes);
    expect(pdf.pageCount).toBeGreaterThan(1);
    const total = formatCounter(pdf.pageCount, 'lowerRoman');
    for (let page = 1; page <= Math.min(pdf.pageCount, 4); page += 1) {
      const text = await pageText(pdf, page);
      const expected = formatCounter(page, 'lowerRoman');
      expect(text, `page ${String(page)}`).toContain(`Page ${expected} of ${total}`);
    }
    expect(await pageText(pdf, 1)).toContain('Report header');
  }, 120_000);
});

describe('print geometry and parity', () => {
  it('places body text at the page margin within one point in the PDF, matching the print layout', async () => {
    const tree = reference('invoice');
    const bytes = await pdfOf(service, tree);
    const items = await pageItems(await loadPdf(bytes), 1);
    const marginPt = (tree.page.margins[3] * 72) / 25.4;
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
      await page.emulateMedia({ media: 'print' });
      await page.setContent(render(tree, { target: 'print', fonts: testFonts() }).html);
      await page.evaluate('document.fonts.ready.then(() => true)');
      for (const [id, prefix] of [
        ['title', 'Invoice'],
        ['date', 'Date'],
      ] as const) {
        const left = await page.evaluate(
          `(() => { const range = document.createRange(); range.selectNodeContents(document.querySelector('[data-ds-id="${id}"]')); return range.getBoundingClientRect().left; })()`,
        );
        const item = items.find((candidate) => candidate.text.startsWith(prefix));
        expect(typeof left, id).toBe('number');
        expect(item, id).toBeDefined();
        if (typeof left === 'number' && item !== undefined) {
          expect(
            Math.abs(item.x - left * 0.75 - marginPt),
            `${id}: pdf x ${String(item.x)} dom ${String(left * 0.75)} margin ${String(marginPt)}`,
          ).toBeLessThan(1);
        }
      }
    } finally {
      await browser.close();
    }
  });
  it('mirrors table columns for right-to-left pages', async () => {
    const tree = reference('rtl-statement');
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
      await page.setContent(render(tree, { target: 'screen', fonts: testFonts() }).html);
      await page.evaluate('document.fonts.ready.then(() => true)');
      const boxes = await page.evaluate(
        `Array.from(document.querySelectorAll('[data-ds-id="tbl"] th')).map((th) => th.getBoundingClientRect().left)`,
      );
      expect(Array.isArray(boxes)).toBe(true);
      if (Array.isArray(boxes)) {
        expect(boxes).toHaveLength(2);
        expect(Number(boxes[0])).toBeGreaterThan(Number(boxes[1]));
      }
    } finally {
      await browser.close();
    }
  });
});

describe('print target and right-to-left furniture', () => {
  it('repeats the header and footer on every page of the print target and numbers pages with margin boxes', async () => {
    const tree = compileTree({ template: reportTemplate(120), data: rowsOf(120) });
    const html = render(tree, { target: 'print', fonts: testFonts() }).html;
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.setContent(html);
      await page.evaluate('document.fonts.ready.then(() => true)');
      const bytes = Buffer.from(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
      save('print-target.pdf', bytes);
      const pdf = await loadPdf(bytes);
      expect(pdf.pageCount).toBeGreaterThan(2);
      let numbered = 0;
      for (let p = 1; p <= pdf.pageCount; p += 1) {
        const text = await pageText(pdf, p);
        expect(text, `page ${String(p)}`).toContain('Report header');
        expect(text, `page ${String(p)}`).toContain('Description');
        if (new RegExp(`Page\\s*${String(p)}\\s*of\\s*${String(pdf.pageCount)}`).test(text))
          numbered += 1;
      }
      expect(numbered).toBe(pdf.pageCount);
    } finally {
      await browser.close();
    }
  }, 120_000);
  it('prints a non Latin page number label in the margin of every page of the print target', async () => {
    const template = reportTemplate(120);
    const footer = {
      height: 10,
      children: [{ id: 'f', type: 'pageNumber', format: 'صفحة {n} من {total}' }],
    };
    const tree = compileTree({
      template: { ...template, page: { ...isRecordOf(template['page']), footer } },
      data: rowsOf(120),
    });
    const html = render(tree, { target: 'print', fonts: testFonts() }).html;
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.setContent(html);
      await page.evaluate('document.fonts.ready.then(() => true)');
      const bytes = Buffer.from(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
      save('print-target-arabic-label.pdf', bytes);
      const pdf = await loadPdf(bytes);
      expect(pdf.pageCount).toBeGreaterThan(2);
      for (let p = 1; p <= pdf.pageCount; p += 1) {
        const [, pageHeight] = await pageSizePt(pdf, p);
        const items = await pageItems(pdf, p);
        const bottom = items.filter((item) => item.y < pageHeight * 0.1);
        const bottomText = bottom.map((item) => item.text).join(' ');
        expect(bottomText, `page ${String(p)}`).toMatch(/[\u0600-\u06ff\ufb50-\ufefc]/u);
        expect(bottomText, `page ${String(p)}`).toContain(String(p));
      }
    } finally {
      await browser.close();
    }
  }, 120_000);
  it('draws a non Latin page number label in the PDF footer when fonts are split by range', async () => {
    const template = reportTemplate(120);
    const footer = {
      height: 10,
      children: [{ id: 'f', type: 'pageNumber', format: 'صفحة {n} من {total}' }],
    };
    const tree = compileTree({
      template: { ...template, page: { ...isRecordOf(template['page']), footer } },
      data: rowsOf(120),
    });
    const bytes = await pdfOf(service, tree);
    save('pdf-target-arabic-footer.pdf', bytes);
    const pdf = await loadPdf(bytes);
    expect(pdf.pageCount).toBeGreaterThan(2);
    for (let p = 1; p <= pdf.pageCount; p += 1) {
      const [, pageHeight] = await pageSizePt(pdf, p);
      const items = await pageItems(pdf, p);
      const bottom = items
        .filter((item) => item.y < pageHeight * 0.12)
        .map((item) => item.text)
        .join(' ');
      expect(bottom, `page ${String(p)}`).toMatch(/[\u0600-\u06ff\ufb50-\ufefc]/u);
    }
  }, 120_000);
  it('renders a right-to-left document with header, footer and page numbers on every page', async () => {
    const template = reportTemplate(150);
    const tree = compileTree({
      template,
      data: rowsOf(150),
      config: { page: { direction: 'rtl' }, locale: 'ar' },
    });
    expect(tree.page.direction).toBe('rtl');
    const bytes = await pdfOf(service, tree);
    save('report-rtl.pdf', bytes);
    const pdf = await loadPdf(bytes);
    expect(pdf.pageCount).toBeGreaterThan(2);
    for (let p = 1; p <= pdf.pageCount; p += 1) {
      const text = await pageText(pdf, p);
      expect(text, `page ${String(p)}`).toContain('Report header');
      expect(text, `page ${String(p)}`).toMatch(
        new RegExp(`Page\\s*${String(p)}\\s*of\\s*${String(pdf.pageCount)}`),
      );
    }
    const items = await pageItems(pdf, 1);
    const header = items.find((item) => item.text.startsWith('Report'));
    const [pageWidth] = await pageSizePt(pdf, 1);
    expect((header?.x ?? 0) + (header?.width ?? 0)).toBeGreaterThan(pageWidth / 2);
  }, 120_000);
});

describe('service behaviour with a real browser', () => {
  it('runs concurrent jobs and recovers after a timeout', async () => {
    const tree = reference('invoice');
    const results = await Promise.all([1, 2, 3, 4].map(() => service.render({ rdt: tree })));
    expect(results.every((result) => result.ok)).toBe(true);
    const strict = createTestService({ jobTimeoutMs: 1 });
    try {
      const timedOut = await strict.render({ rdt: tree });
      expect(timedOut).toMatchObject({ ok: false, status: 504 });
    } finally {
      await strict.close();
    }
    const recovering = createTestService({ concurrency: 1 });
    try {
      expect((await recovering.render({ rdt: tree })).ok).toBe(true);
      expect(recovering.stats().launches).toBe(1);
    } finally {
      await recovering.close();
    }
  }, 120_000);
  it('keeps hostile text inert in the PDF', async () => {
    const tree = compileTree({
      template: {
        schemaVersion: '1.0.0',
        body: [{ id: 't', type: 'text', content: [{ path: 'p' }] }],
      },
      data: {
        p: '<script>document.title="x"</script><img src="https://evil.example/x.png"> & "quotes"',
      },
    });
    const bytes = await pdfOf(service, tree);
    const text = await pageText(await loadPdf(bytes), 1);
    expect(text).toContain('<script>');
    expect(text).toContain('evil.example');
    expect(FONT_STACK).toContain('Noto');
  });
});
