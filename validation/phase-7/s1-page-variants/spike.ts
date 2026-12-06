import type { Browser } from 'playwright';
import { PDFDocument, PDFName } from '@cantoo/pdf-lib';
import {
  fontReport,
  loadPdf,
  pageItems,
  pageSizePt,
  pageText,
  rasterize,
} from '../../lib/pdf-inspect.js';
import { renderPdf, type PdfOptions } from '../../lib/pdf.js';
import { finish, newResult, record, saveArtifact, type GateResult } from '../../lib/result.js';
import {
  FTR_EVEN,
  FTR_ODD,
  HDR_FIRST,
  HDR_LAST,
  HDR_MID,
  bodyDocument,
  footerTemplate,
  furnitureDocument,
  headerTemplate,
  linkedOutlineDocument,
  marginBoxDocument,
  plainBodyDocument,
} from './document.js';

const LINES = Number(process.env['S1_LINES'] ?? '190');
const GATE = 's1-page-variants';
const ARABIC = /[\u0600-\u06ff\ufb50-\ufefc]/;
const BODY_LINE = /BODY-LINE-(\d+)/;

interface Report {
  readonly strategy: string;
  readonly pages: number;
  readonly firstHeader: boolean;
  readonly midHeader: boolean;
  readonly lastHeader: boolean;
  readonly oddEvenFooter: boolean;
  readonly pageXofY: boolean;
  readonly arabicOnMid: boolean;
  readonly runningSectionClear: boolean | null;
  readonly pageBreaksStable: boolean;
  readonly bytes: number;
  readonly ms: number;
  readonly fonts: string;
}

const CSS_OPTIONS: PdfOptions = { preferCSSPageSize: true, printBackground: true };

async function pageStarts(bytes: Buffer): Promise<number[]> {
  const pdf = await loadPdf(bytes);
  const starts: number[] = [];
  for (let p = 1; p <= pdf.pageCount; p += 1) {
    const numbers = (await pageItems(pdf, p))
      .map((i) => BODY_LINE.exec(i.text)?.[1])
      .filter((v): v is string => v !== undefined)
      .map(Number);
    starts.push(numbers.length === 0 ? -1 : Math.min(...numbers));
  }
  return starts;
}

async function evaluate(
  name: string,
  bytes: Buffer,
  ms: number,
  reference: readonly number[],
  runningFrom: number | null,
): Promise<Report> {
  saveArtifact(GATE, `${name}.pdf`, bytes);
  const pdf = await loadPdf(bytes);
  const n = pdf.pageCount;
  let first = false;
  let mid = true;
  let last = false;
  let footers = true;
  let numbers = true;
  let arabic = true;
  let clear: boolean | null = runningFrom === null ? null : true;
  for (let p = 1; p <= n; p += 1) {
    const text = await pageText(pdf, p);
    const items = await pageItems(pdf, p);
    const hasFirst = text.includes(HDR_FIRST);
    const hasMid = text.includes(HDR_MID);
    const hasLast = text.includes(HDR_LAST);
    if (p === 1) first = hasFirst && !hasMid && !hasLast;
    else if (p === n) last = hasLast && !hasMid && !hasFirst;
    else if (!(hasMid && !hasFirst && !hasLast)) mid = false;
    const expected = p % 2 === 1 ? FTR_ODD : FTR_EVEN;
    const other = p % 2 === 1 ? FTR_EVEN : FTR_ODD;
    if (!text.includes(expected) || text.includes(other)) footers = false;
    if (!new RegExp(`Page\\s*${String(p)}\\s*of\\s*${String(n)}`).test(text)) numbers = false;
    if (p > 1 && p < n && !items.some((i) => ARABIC.test(i.text))) arabic = false;
    if (runningFrom !== null && p >= runningFrom) {
      const demo = items.find((i) => i.text.startsWith('DEMO'));
      const bodyTop = Math.max(
        ...items.filter((i) => i.text.includes('BODY-LINE')).map((i) => i.y),
        0,
      );
      if (demo === undefined || demo.y < bodyTop + 2) clear = false;
    }
  }
  const starts = await pageStarts(bytes);
  const fonts = fontReport(bytes);
  return {
    strategy: name,
    pages: n,
    firstHeader: first,
    midHeader: mid,
    lastHeader: last,
    oddEvenFooter: footers,
    pageXofY: numbers,
    arabicOnMid: arabic,
    runningSectionClear: clear,
    pageBreaksStable:
      starts.length === reference.length && starts.every((v, i) => v === reference[i]),
    bytes: bytes.length,
    ms: Math.round(ms),
    fonts: fonts.baseFonts.join(', '),
  };
}

async function reference(
  browser: Browser,
  html: string,
): Promise<{ starts: number[]; pages: number }> {
  const { pdf } = await renderPdf(browser, html, CSS_OPTIONS);
  const starts = await pageStarts(pdf);
  return { starts, pages: starts.length };
}

async function marginBoxes(browser: Browser): Promise<Report> {
  const html = marginBoxDocument(LINES);
  const ref = await reference(browser, html);
  const { pdf, renderMs } = await renderPdf(browser, html, CSS_OPTIONS);
  return evaluate('A-margin-boxes', pdf, renderMs, ref.starts, null);
}

type Variant = 'first' | 'mid-odd' | 'mid-even' | 'last';

function variantOf(p: number, pages: number): Variant {
  if (p === 1) return 'first';
  if (p === pages) return 'last';
  return p % 2 === 1 ? 'mid-odd' : 'mid-even';
}

async function ranged(
  browser: Browser,
  pages: number,
  grouped: boolean,
): Promise<{ bytes: Buffer; ms: number }> {
  const started = performance.now();
  const html = plainBodyDocument(LINES, 25, 45);
  const groups = new Map<string, number[]>();
  for (let p = 1; p <= pages; p += 1) {
    const key = grouped ? variantOf(p, pages) : `p${String(p)}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const parts = new Map<number, { doc: PDFDocument; index: number }>();
  for (const members of groups.values()) {
    const sample = members[0] ?? 1;
    const variant = variantOf(sample, pages);
    const header = variant === 'first' ? HDR_FIRST : variant === 'last' ? HDR_LAST : HDR_MID;
    const footer = sample % 2 === 1 ? FTR_ODD : FTR_EVEN;
    const { pdf } = await renderPdf(browser, html, {
      ...CSS_OPTIONS,
      displayHeaderFooter: true,
      headerTemplate: headerTemplate(header, variant.startsWith('mid'), sample > 1),
      footerTemplate: footerTemplate(footer),
      pageRanges: members.join(','),
    });
    const doc = await PDFDocument.load(pdf);
    members.forEach((member, index) => parts.set(member, { doc, index }));
  }
  const merged = await PDFDocument.create();
  for (let p = 1; p <= pages; p += 1) {
    const part = parts.get(p);
    if (part === undefined) continue;
    const [copied] = await merged.copyPages(part.doc, [part.index]);
    if (copied !== undefined) merged.addPage(copied);
  }
  return { bytes: Buffer.from(await merged.save()), ms: performance.now() - started };
}

async function overlay(browser: Browser): Promise<{ report: Report; bytes: Buffer }> {
  const started = performance.now();
  const html = plainBodyDocument(LINES, 25, 45);
  const ref = await reference(browser, html);
  const body = await renderPdf(browser, html, CSS_OPTIONS);
  const bodyDoc = await PDFDocument.load(body.pdf);
  const count = bodyDoc.getPageCount();
  const furniture = await renderPdf(
    browser,
    furnitureDocument({ pageCount: count, runningFrom: 2 }),
    CSS_OPTIONS,
  );
  const furnitureDoc = await PDFDocument.load(furniture.pdf);
  const embedded = await bodyDoc.embedPdf(furnitureDoc, furnitureDoc.getPageIndices());
  bodyDoc.getPages().forEach((page, index) => {
    const layer = embedded[index];
    if (layer !== undefined) page.drawPage(layer);
  });
  const bytes = Buffer.from(await bodyDoc.save());
  const report = await evaluate(
    'C-overlay-stamp',
    bytes,
    performance.now() - started,
    ref.starts,
    2,
  );
  return { report, bytes };
}

async function taggedSurvival(browser: Browser): Promise<Record<string, boolean>> {
  const html = plainBodyDocument(LINES, 25, 45);
  const { pdf } = await renderPdf(browser, html, { ...CSS_OPTIONS, tagged: true });
  const source = await PDFDocument.load(pdf);
  const hasTree = (doc: PDFDocument): boolean => doc.catalog.has(PDFName.of('StructTreeRoot'));
  const resaved = await PDFDocument.load(await source.save());
  const copied = await PDFDocument.create();
  const [first] = await copied.copyPages(source, [0]);
  if (first !== undefined) copied.addPage(first);
  return {
    chromiumTagged: hasTree(source),
    afterLoadAndSave: hasTree(resaved),
    afterCopyPages: hasTree(copied),
  };
}

async function furnitureSurvival(
  browser: Browser,
): Promise<Record<string, boolean | number | string>> {
  const html = linkedOutlineDocument(LINES);
  const { pdf: sourceBytes } = await renderPdf(browser, html, {
    ...CSS_OPTIONS,
    tagged: true,
    outline: true,
  });
  saveArtifact(GATE, 'links-outline-source.pdf', sourceBytes);
  const sourceLoaded = await loadPdf(sourceBytes);
  const sourceOutline = await sourceLoaded.doc.getOutline();
  const sourceLinksByPage: number[] = [];
  for (let p = 1; p <= sourceLoaded.pageCount; p += 1) {
    const page = await sourceLoaded.doc.getPage(p);
    const annotations = await page.getAnnotations();
    sourceLinksByPage.push(
      annotations.filter((a: { subtype?: string }) => a.subtype === 'Link').length,
    );
  }

  const bodyDoc = await PDFDocument.load(sourceBytes);
  const count = bodyDoc.getPageCount();
  const furniture = await renderPdf(
    browser,
    furnitureDocument({ pageCount: count, runningFrom: 1 }),
    CSS_OPTIONS,
  );
  const furnitureDoc = await PDFDocument.load(furniture.pdf);
  const embedded = await bodyDoc.embedPdf(furnitureDoc, furnitureDoc.getPageIndices());
  bodyDoc.getPages().forEach((page, index) => {
    const layer = embedded[index];
    if (layer !== undefined) page.drawPage(layer);
  });
  const mergedBytes = Buffer.from(await bodyDoc.save());
  saveArtifact(GATE, 'links-outline-merged.pdf', mergedBytes);

  const mergedLoaded = await loadPdf(mergedBytes);
  const mergedOutline = await mergedLoaded.doc.getOutline();
  const mergedLinksByPage: number[] = [];
  for (let p = 1; p <= mergedLoaded.pageCount; p += 1) {
    const page = await mergedLoaded.doc.getPage(p);
    const annotations = await page.getAnnotations();
    mergedLinksByPage.push(
      annotations.filter((a: { subtype?: string }) => a.subtype === 'Link').length,
    );
  }

  const countImages = (bytes: Buffer): number =>
    [...bytes.toString('latin1').matchAll(/\/Subtype\s*\/Image/g)].length;
  const sourceImages = countImages(sourceBytes);
  const mergedImages = countImages(mergedBytes);

  const sourceSize = await pageSizePt(sourceLoaded, 1);
  const mergedSize = await pageSizePt(mergedLoaded, 1);
  const dimensionsSurvive = sourceSize[0] === mergedSize[0] && sourceSize[1] === mergedSize[1];

  const sourceTitle = bodyDoc.getTitle();
  const mergedTitle = (await PDFDocument.load(mergedBytes)).getTitle();

  return {
    sourceOutlineEntries: sourceOutline.length,
    sourceLinkAnnotations: sourceLinksByPage.reduce((a, b) => a + b, 0),
    mergedOutlineEntries: mergedOutline.length,
    mergedLinkAnnotations: mergedLinksByPage.reduce((a, b) => a + b, 0),
    outlineSurvives: sourceOutline.length > 0 && sourceOutline.length === mergedOutline.length,
    linksSurvive:
      sourceLinksByPage.reduce((a, b) => a + b, 0) > 0 &&
      sourceLinksByPage.every((v, i) => v === mergedLinksByPage[i]),
    sourceImages,
    mergedImages,
    imagesSurvive: sourceImages > 0 && sourceImages === mergedImages,
    sourceWidthPt: sourceSize[0],
    sourceHeightPt: sourceSize[1],
    mergedWidthPt: mergedSize[0],
    mergedHeightPt: mergedSize[1],
    dimensionsSurvive,
    sourceTitle: sourceTitle ?? '',
    mergedTitle: mergedTitle ?? '',
    titleSurvives:
      sourceTitle !== undefined && sourceTitle.length > 0 && sourceTitle === mergedTitle,
  };
}

export async function runS1(browser: Browser): Promise<GateResult> {
  const result = newResult(GATE);
  result.metrics['chromium'] = browser.version();
  const sizing = await reference(browser, bodyDocument(LINES, 25, 45, true));
  result.metrics['bodyPages'] = sizing.pages;
  const reports: Report[] = [await marginBoxes(browser)];
  const perPage = await ranged(browser, sizing.pages, false);
  reports.push(
    await evaluate('B1-ranges-one-call-per-page', perPage.bytes, perPage.ms, sizing.starts, 2),
  );
  const grouped = await ranged(browser, sizing.pages, true);
  reports.push(
    await evaluate('B2-ranges-grouped-by-variant', grouped.bytes, grouped.ms, sizing.starts, 2),
  );
  const stamped = await overlay(browser);
  reports.push(stamped.report);
  const tagged = await taggedSurvival(browser);
  for (const [k, v] of Object.entries(tagged)) result.metrics[`tagged.${k}`] = v;
  const survival = await furnitureSurvival(browser);
  for (const [k, v] of Object.entries(survival)) result.metrics[`survival.${k}`] = v;
  record(result, 'C-overlay: document outline survives', survival['outlineSurvives'] === true);
  record(result, 'C-overlay: link annotations survive', survival['linksSurvive'] === true);
  record(result, 'C-overlay: embedded images survive', survival['imagesSurvive'] === true);
  record(result, 'C-overlay: page dimensions survive', survival['dimensionsSurvive'] === true);
  record(result, 'C-overlay: PDF metadata title survives', survival['titleSurvives'] === true);
  saveArtifact(GATE, 'strategies.json', `${JSON.stringify(reports, null, 2)}\n`);
  const doc = await loadPdf(stamped.bytes);
  for (const page of [1, 2, doc.pageCount]) {
    saveArtifact(GATE, `C-page-${String(page)}.png`, (await rasterize(doc, page, 72)).png);
  }
  for (const r of reports) {
    const key = r.strategy;
    result.metrics[`${key}.ms`] = r.ms;
    result.metrics[`${key}.bytes`] = r.bytes;
    record(result, `${key}: first page header`, r.firstHeader);
    record(result, `${key}: middle page header`, r.midHeader);
    record(result, `${key}: last page header`, r.lastHeader);
    record(result, `${key}: odd and even footer`, r.oddEvenFooter);
    record(result, `${key}: page X of Y`, r.pageXofY);
    record(result, `${key}: Arabic text on middle pages`, r.arabicOnMid);
    if (r.runningSectionClear !== null) {
      record(result, `${key}: running section below header, clear of body`, r.runningSectionClear);
    }
    record(result, `${key}: page breaks equal the body only render`, r.pageBreaksStable);
  }
  return finish(result);
}
