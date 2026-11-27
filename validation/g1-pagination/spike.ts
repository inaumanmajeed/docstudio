import type { Browser } from 'playwright';
import {
  fontReport,
  loadPdf,
  pageItems,
  pageSizePt,
  pageText,
  rasterize,
} from '../lib/pdf-inspect.js';
import { renderPdf } from '../lib/pdf.js';
import { finish, newResult, record, saveArtifact, type GateResult } from '../lib/result.js';
import {
  buildDocument,
  FOOTER_TEMPLATE,
  HEADER_TEMPLATE,
  HEADER_TEXT,
  KEEP_BLOCKS,
} from './document.js';

const PDF_OPTIONS = {
  preferCSSPageSize: true,
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: HEADER_TEMPLATE,
  footerTemplate: FOOTER_TEMPLATE,
} as const;

export async function runG1(browser: Browser): Promise<GateResult> {
  const result = newResult('g1-pagination');
  const rows = 500;
  const hugeRowIndex = 249;

  const main = await renderPdf(browser, buildDocument({ rows, hugeRowIndex }), PDF_OPTIONS);
  saveArtifact(result.gate, 'g1-500-rows.pdf', main.pdf);
  const pdf = await loadPdf(main.pdf);
  const pages: string[] = [];
  for (let p = 1; p <= pdf.pageCount; p += 1) pages.push(await pageText(pdf, p));

  result.metrics['pages'] = pdf.pageCount;
  result.metrics['renderMs500'] = Math.round(main.renderMs);
  result.metrics['pdfBytes500'] = main.pdf.length;
  const [w, h] = await pageSizePt(pdf, 1);
  result.metrics['pageWidthPt'] = Number(w.toFixed(2));
  result.metrics['pageHeightPt'] = Number(h.toFixed(2));

  record(
    result,
    'document spans many pages',
    pdf.pageCount >= 12,
    `${String(pdf.pageCount)} pages`,
  );

  const headerEverywhere = pages.every((t) => t.includes(HEADER_TEXT));
  record(result, 'page header present on every page', headerEverywhere);

  const wrongFooter: number[] = [];
  pages.forEach((t, i) => {
    const expected = new RegExp(`Page\\s*${String(i + 1)}\\s*of\\s*${String(pdf.pageCount)}`);
    if (!expected.test(t)) wrongFooter.push(i + 1);
  });
  record(
    result,
    'footer "Page X of Y" correct on every page',
    wrongFooter.length === 0,
    wrongFooter.join(','),
  );

  const rowPages = pages.map((t, i) => ({ t, i })).filter(({ t }) => /R-\d{4}/.test(t));
  const missingHeader = rowPages.filter(
    ({ t }) =>
      !(
        t.includes('Ref') &&
        t.includes('Description') &&
        t.includes('Qty') &&
        t.includes('Amount')
      ),
  );
  record(
    result,
    'table header repeats on every page that carries rows',
    missingHeader.length === 0,
    `${String(rowPages.length)} table pages, missing on ${missingHeader.map(({ i }) => String(i + 1)).join(',') || 'none'}`,
  );

  const idCounts = new Map<string, number>();
  for (const t of pages)
    for (const m of t.matchAll(/R-\d{4}/g)) idCounts.set(m[0], (idCounts.get(m[0]) ?? 0) + 1);
  let missing = 0;
  let duplicated = 0;
  for (let i = 1; i <= rows; i += 1) {
    const c = idCounts.get(`R-${String(i).padStart(4, '0')}`) ?? 0;
    if (c === 0) missing += 1;
    if (c > 1) duplicated += 1;
  }
  record(
    result,
    'all 500 rows present exactly once',
    missing === 0 && duplicated === 0,
    `missing ${String(missing)}, duplicated ${String(duplicated)}`,
  );

  const splitRows: string[] = [];
  for (let i = 1; i <= rows; i += 1) {
    const id = `R-${String(i).padStart(4, '0')}`;
    const idPage = pages.findIndex((t) => t.includes(id));
    const endPage = pages.findIndex((t) => new RegExp(`~\\s*${String(i)}\\s*~`).test(t));
    if (idPage !== endPage) splitRows.push(id);
  }
  result.metrics['splitRows'] = splitRows.join(',');
  record(
    result,
    'rows are kept whole except a row taller than a page',
    splitRows.length === 1 && splitRows[0] === `R-${String(hugeRowIndex + 1).padStart(4, '0')}`,
    `split: ${splitRows.join(',') || 'none'}`,
  );

  const brokenKeep: number[] = [];
  for (let k = 0; k < KEEP_BLOCKS; k += 1) {
    const start = pages.findIndex((t) => t.includes(`KEEP-${String(k)}-START`));
    const end = pages.findIndex((t) => t.includes(`KEEP-${String(k)}-END`));
    if (start === -1 || start !== end) brokenKeep.push(k);
  }
  record(
    result,
    'keep-together blocks are never split',
    brokenKeep.length === 0,
    brokenKeep.join(','),
  );
  const keepPages = new Set<number>();
  for (let k = 0; k < KEEP_BLOCKS; k += 1)
    keepPages.add(pages.findIndex((t) => t.includes(`KEEP-${String(k)}-START`)));
  result.metrics['keepBlockPagesUsed'] = keepPages.size;

  const appendixPageIndex = pages.findIndex((t) => t.includes('APPENDIX-START'));
  const appendixItems = await pageItems(pdf, appendixPageIndex + 1);
  const heading = appendixItems.find((i) => i.text.includes('APPENDIX-START'));
  const body = appendixItems.filter(
    (i) =>
      i.text.trim().length > 0 &&
      !i.text.includes(HEADER_TEXT) &&
      !/Page\s*\d/.test(i.text) &&
      i.text !== 'Confidential',
  );
  const topmost = body.length === 0 ? undefined : body.reduce((a, b) => (b.y > a.y ? b : a));
  record(
    result,
    'forced page break starts the appendix on a new page',
    heading !== undefined &&
      topmost !== undefined &&
      topmost.text.includes('APPENDIX-START') &&
      !pages.slice(0, appendixPageIndex).some((t) => t.includes('APPENDIX-START')),
    `page ${String(appendixPageIndex + 1)}`,
  );
  record(result, 'appendix is on the last page', appendixPageIndex === pdf.pageCount - 1);

  const fonts = fontReport(main.pdf);
  result.metrics['fonts'] = fonts.baseFonts.join(',');
  record(result, 'fonts are embedded subsets', fonts.allSubsetEmbedded, fonts.baseFonts.join(', '));

  for (const page of [1, 2, pdf.pageCount]) {
    const raster = await rasterize(pdf, page, 72);
    saveArtifact(result.gate, `page-${String(page)}.png`, raster.png);
  }

  const stress = await renderPdf(
    browser,
    buildDocument({ rows: 5000, hugeRowIndex: null }),
    PDF_OPTIONS,
  );
  const stressPdf = await loadPdf(stress.pdf);
  result.metrics['renderMs5000'] = Math.round(stress.renderMs);
  result.metrics['pages5000'] = stressPdf.pageCount;
  result.metrics['pdfBytes5000'] = stress.pdf.length;
  record(
    result,
    '5000 row stress document renders',
    stressPdf.pageCount > 100,
    `${String(stressPdf.pageCount)} pages in ${String(Math.round(stress.renderMs))} ms`,
  );

  return finish(result);
}
