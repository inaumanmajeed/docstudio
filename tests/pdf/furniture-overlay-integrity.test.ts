import { PDFDocument, PDFName } from '@cantoo/pdf-lib';
import { chromium, type Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadPdf, pageSizePt } from '../../validation/lib/pdf-inspect.js';
import { overlayFurniture } from '../../src/server/pdf-lib.js';

const PIXEL_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function bodyHtml(): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Overlay integrity check</title></head><body>
<h1 id="top">Section one</h1>
<p><a href="#section-two">Jump to section two</a></p>
<p><a href="https://example.com/docstudio">External reference</a></p>
<p><img src="data:image/png;base64,${PIXEL_PNG}" width="40" height="40" alt="mark"></p>
<p>Body page one.</p>
<div style="break-before:page"></div>
<h1 id="section-two">Section two</h1>
<p>Body page two.</p>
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
  await bodyPage.setContent(bodyHtml());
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

  it('preserves the document outline', async () => {
    const source = await loadPdf(Buffer.from(bodyBytes));
    const merged = await loadPdf(Buffer.from(mergedBytes));
    const sourceOutline = await source.doc.getOutline();
    const mergedOutline = await merged.doc.getOutline();
    expect(sourceOutline.length).toBeGreaterThan(0);
    expect(mergedOutline.length).toBe(sourceOutline.length);
  });

  it('preserves link annotations on every page', async () => {
    const source = await loadPdf(Buffer.from(bodyBytes));
    const merged = await loadPdf(Buffer.from(mergedBytes));
    const linksOf = async (pdf: typeof source, p: number): Promise<number> => {
      const page = await pdf.doc.getPage(p);
      const annotations = await page.getAnnotations();
      return annotations.filter((a: { subtype?: string }) => a.subtype === 'Link').length;
    };
    let sourceTotal = 0;
    for (let p = 1; p <= source.pageCount; p += 1) {
      const sourceLinks = await linksOf(source, p);
      const mergedLinks = await linksOf(merged, p);
      expect(mergedLinks).toBe(sourceLinks);
      sourceTotal += sourceLinks;
    }
    expect(sourceTotal).toBeGreaterThan(0);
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
