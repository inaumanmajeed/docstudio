import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { PDFDocument, PDFName } from '@cantoo/pdf-lib';
import { chromium, type Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fontReport, loadPdf, pageSizePt } from '../../validation/lib/pdf-inspect.js';
import { overlayFurniture } from '../../src/server/pdf-lib.js';

const require = createRequire(import.meta.url);

const PIXEL_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function embeddedFontBase64(): string {
  const manifest = require.resolve('@fontsource/noto-sans/package.json');
  const bytes = readFileSync(join(dirname(manifest), 'files', 'noto-sans-latin-400-normal.woff2'));
  return bytes.toString('base64');
}

function bodyHtml(fontBase64: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Overlay integrity check</title>
<style>
@font-face { font-family: 'OverlayCheckFace'; src: url(data:font/woff2;base64,${fontBase64}) format('woff2'); }
body { font-family: 'OverlayCheckFace', sans-serif; }
</style>
</head><body>
<h1 id="top">Section one</h1>
<p><a href="#section-two">Jump to section two</a></p>
<p><a href="https://example.com/docstudio">External reference</a></p>
<p><img src="data:image/png;base64,${PIXEL_PNG}" width="40" height="40" alt="mark"></p>
<p>Body page one uses the embedded font for these glyphs.</p>
<div style="break-before:page"></div>
<h1 id="section-two">Section two</h1>
<p>Body page two uses the embedded font for these glyphs.</p>
</body></html>`;
}

function furnitureHtml(pageCount: number): string {
  const sheets = Array.from(
    { length: pageCount },
    (_, i) =>
      `<section style="position:relative;width:210mm;height:297mm;break-after:page;overflow:hidden"><div style="position:absolute;bottom:10mm;left:15mm">Overlaid footer, page ${String(i + 1)} of ${String(pageCount)}</div></section>`,
  ).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:210mm 297mm;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0}</style></head><body>${sheets}</body></html>`;
}

function countImages(bytes: Uint8Array): number {
  return [
    ...Buffer.from(bytes)
      .toString('latin1')
      .matchAll(/\/Subtype\s*\/Image/g),
  ].length;
}

function strOf(value: unknown): string {
  if (typeof value !== 'object' || value === null || !('str' in value)) return '';
  const { str } = value;
  return typeof str === 'string' ? str : '';
}

let browser: Browser;
let bodyBytes: Uint8Array;
let mergedBytes: Uint8Array;

beforeAll(async () => {
  browser = await chromium.launch();
  const bodyPage = await browser.newPage();
  await bodyPage.setContent(bodyHtml(embeddedFontBase64()));
  await bodyPage.evaluate(() => document.fonts.ready);
  bodyBytes = await bodyPage.pdf({
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true,
    outline: true,
  });
  const bodyDoc = await loadPdf(Buffer.from(bodyBytes));
  const furniturePage = await browser.newPage();
  await furniturePage.setContent(furnitureHtml(bodyDoc.pageCount));
  const furnitureBytes = await furniturePage.pdf({
    preferCSSPageSize: true,
    printBackground: true,
  });
  mergedBytes = await overlayFurniture({ PDFDocument }, bodyBytes, furnitureBytes);
}, 60_000);

afterAll(async () => {
  await browser.close();
});

describe('overlayFurniture preserves body PDF integrity', () => {
  it('keeps the page count stable', async () => {
    const source = await loadPdf(Buffer.from(bodyBytes));
    const merged = await loadPdf(Buffer.from(mergedBytes));
    expect(merged.pageCount).toBe(source.pageCount);
    expect(merged.pageCount).toBe(2);
  });

  it('preserves the document outline, its titles and its page destinations', async () => {
    const source = await loadPdf(Buffer.from(bodyBytes));
    const merged = await loadPdf(Buffer.from(mergedBytes));
    const sourceOutline = await source.doc.getOutline();
    const mergedOutline = await merged.doc.getOutline();
    expect(sourceOutline.length).toBeGreaterThan(0);
    expect(mergedOutline.length).toBe(sourceOutline.length);
    expect(mergedOutline.map((item: { title: string }) => item.title)).toEqual(
      sourceOutline.map((item: { title: string }) => item.title),
    );
    expect(mergedOutline.map((item: { dest: unknown }) => JSON.stringify(item.dest))).toEqual(
      sourceOutline.map((item: { dest: unknown }) => JSON.stringify(item.dest)),
    );
  });

  it('preserves link annotations on every page, including the external URL and the internal destination', async () => {
    const source = await loadPdf(Buffer.from(bodyBytes));
    const merged = await loadPdf(Buffer.from(mergedBytes));
    interface LinkAnnotation {
      readonly url: string | undefined;
      readonly dest: unknown;
    }
    const isRecord = (value: unknown): value is Record<string, unknown> =>
      typeof value === 'object' && value !== null;
    const linksOf = async (pdf: typeof source, p: number): Promise<LinkAnnotation[]> => {
      const page = await pdf.doc.getPage(p);
      const annotations: unknown = await page.getAnnotations();
      if (!Array.isArray(annotations)) return [];
      const links: LinkAnnotation[] = [];
      for (const item of annotations) {
        if (!isRecord(item) || item['subtype'] !== 'Link') continue;
        links.push({
          url: typeof item['url'] === 'string' ? item['url'] : undefined,
          dest: item['dest'],
        });
      }
      return links;
    };
    let sourceTotal = 0;
    for (let p = 1; p <= source.pageCount; p += 1) {
      const sourceLinks = await linksOf(source, p);
      const mergedLinks = await linksOf(merged, p);
      expect(mergedLinks.map((a) => a.url)).toEqual(sourceLinks.map((a) => a.url));
      expect(mergedLinks.map((a) => a.dest)).toEqual(sourceLinks.map((a) => a.dest));
      sourceTotal += sourceLinks.length;
    }
    expect(sourceTotal).toBeGreaterThan(0);
    const page1Links = await linksOf(source, 1);
    expect(page1Links.some((a) => a.url === 'https://example.com/docstudio')).toBe(true);
    expect(page1Links.some((a) => a.dest === 'section-two')).toBe(true);
  });

  it('preserves PDF metadata (title)', async () => {
    const sourceDoc = await PDFDocument.load(bodyBytes);
    const mergedDoc = await PDFDocument.load(mergedBytes);
    expect(mergedDoc.getTitle()).toBe(sourceDoc.getTitle());
    expect(mergedDoc.getTitle()).toBe('Overlay integrity check');
  });

  it('preserves the embedded image', () => {
    expect(countImages(mergedBytes)).toBe(countImages(bodyBytes));
    expect(countImages(bodyBytes)).toBeGreaterThan(0);
  });

  it('preserves page dimensions', async () => {
    const source = await loadPdf(Buffer.from(bodyBytes));
    const merged = await loadPdf(Buffer.from(mergedBytes));
    for (let p = 1; p <= source.pageCount; p += 1) {
      const sourceSize = await pageSizePt(source, p);
      const mergedSize = await pageSizePt(merged, p);
      expect(mergedSize).toEqual(sourceSize);
    }
  });

  it('keeps tagged accessibility structure through the merge', async () => {
    const mergedDoc = await PDFDocument.load(mergedBytes);
    expect(mergedDoc.catalog.has(PDFName.of('StructTreeRoot'))).toBe(true);
    const countStructElems = (bytes: Uint8Array): number =>
      [
        ...Buffer.from(bytes)
          .toString('latin1')
          .matchAll(/\/StructElem/g),
      ].length;
    const sourceStructElems = countStructElems(bodyBytes);
    expect(sourceStructElems).toBeGreaterThan(0);
    expect(countStructElems(mergedBytes)).toBe(sourceStructElems);
  });

  it('keeps the body document font embedded and subset after the merge', () => {
    const source = fontReport(Buffer.from(bodyBytes));
    const merged = fontReport(Buffer.from(mergedBytes));
    expect(source.fontFileStreams).toBeGreaterThan(0);
    expect(source.allSubsetEmbedded).toBe(true);
    expect(merged.allSubsetEmbedded).toBe(true);
    for (const name of source.baseFonts) expect(merged.baseFonts).toContain(name);
    expect(merged.fontFileStreams).toBeGreaterThanOrEqual(source.fontFileStreams);
  });

  it('draws the furniture overlay content onto every page', async () => {
    const merged = await loadPdf(Buffer.from(mergedBytes));
    for (let p = 1; p <= merged.pageCount; p += 1) {
      const page = await merged.doc.getPage(p);
      const content = await page.getTextContent();
      const text = content.items.map(strOf).join(' ');
      expect(text).toContain(`Overlaid footer, page ${String(p)} of ${String(merged.pageCount)}`);
    }
  });
});
