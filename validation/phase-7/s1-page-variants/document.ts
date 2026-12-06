import { fontFaceCss } from '../../lib/fonts.js';

export const HDR_FIRST = 'HDR-FIRST';
export const HDR_MID = 'HDR-MID';
export const HDR_LAST = 'HDR-LAST';
export const FTR_ODD = 'FTR-ODD';
export const FTR_EVEN = 'FTR-EVEN';
export const DEMO_FLOW = 'DEMO-FLOW';
export const DEMO_RUN = 'DEMO-RUN';
export const ARABIC_MID = 'رأس المستند';

const FONTS = fontFaceCss(['DS Sans', 'DS Sans Arabic']);

export function bodyLines(count: number): string {
  return Array.from(
    { length: count },
    (_, i) =>
      `<p>BODY-LINE-${String(i + 1)} lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod</p>`,
  ).join('');
}

const PRELOAD = `<div aria-hidden="true" style="position:absolute;visibility:hidden;height:0;overflow:hidden"><span style="font-family:'DS Sans'">A</span><span style="font-family:'DS Sans Arabic'">Aأ</span></div>`;

const BASE = `${FONTS}
html{font-family:'DS Sans',sans-serif;font-size:10pt;line-height:1.4}
body{margin:0}
p{margin:0 0 2mm}`;

export function marginBoxDocument(lines: number): string {
  const page = `@page{size:A4;margin:25mm 15mm;
@top-center{content:"${HDR_MID}";font:8pt 'DS Sans'}
@top-right{content:"${ARABIC_MID}";font:8pt 'DS Sans Arabic';direction:rtl}
@bottom-center{content:"${FTR_ODD} Page " counter(page) " of " counter(pages);font:8pt 'DS Sans'}}
@page :first{@top-center{content:"${HDR_FIRST}";font:8pt 'DS Sans'}@top-right{content:none}}
@page :left{@bottom-center{content:"${FTR_EVEN} Page " counter(page) " of " counter(pages);font:8pt 'DS Sans'}}`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}${page}</style></head><body>${PRELOAD}${bodyLines(lines)}</body></html>`;
}

export function plainBodyDocument(lines: number, topFirst: number, topRest: number): string {
  return bodyDocument(lines, topFirst, topRest, true);
}

export function bodyDocument(
  lines: number,
  topFirst: number,
  topRest: number,
  withDemo: boolean,
): string {
  const page = `@page{size:A4;margin:${String(topRest)}mm 15mm 25mm 15mm}@page :first{margin-top:${String(topFirst)}mm}`;
  const demo = withDemo ? `<p style="font-weight:700">${DEMO_FLOW}</p>` : '';
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}${page}</style></head><body>${PRELOAD}${demo}${bodyLines(lines)}</body></html>`;
}

export function headerTemplate(label: string, arabic: boolean, demo: boolean): string {
  const ar = arabic
    ? `<span style="font-family:'DS Sans Arabic',sans-serif;direction:rtl">${ARABIC_MID}</span>`
    : '';
  return `<style>${FONTS}</style><div style="font-family:'DS Sans',sans-serif;font-size:8pt;width:100%;padding:0 15mm;display:flex;justify-content:space-between;box-sizing:border-box"><span>${label}</span>${ar}</div>${demo ? `<div style="font-family:'DS Sans',sans-serif;font-size:10pt;font-weight:700;padding:3mm 15mm 0;box-sizing:border-box">${DEMO_RUN}</div>` : ''}`;
}

export function footerTemplate(label: string): string {
  return `<style>${FONTS}</style><div style="font-family:'DS Sans',sans-serif;font-size:8pt;width:100%;text-align:center">${label} Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`;
}

const PIXEL_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

export function linkedOutlineDocument(lines: number): string {
  const before = bodyLines(Math.floor(lines / 2));
  const after = bodyLines(Math.ceil(lines / 2));
  return `<!doctype html><html><head><meta charset="utf-8"><title>DocStudio survival check</title><meta name="author" content="DocStudio"><style>${BASE}</style><style>@page{size:A4;margin:25mm 15mm}</style></head><body>${PRELOAD}<h1 id="top">Section one</h1><p><a href="#section-two">Jump to section two</a></p><p><a href="https://example.com/docstudio">External reference</a></p><p><img src="data:image/png;base64,${PIXEL_PNG}" width="40" height="40" alt="mark"></p>${before}<h1 id="section-two">Section two</h1>${after}</body></html>`;
}

export interface FurnitureRules {
  readonly pageCount: number;
  readonly runningFrom: number;
}

export function furnitureDocument(rules: FurnitureRules): string {
  const pages = Array.from({ length: rules.pageCount }, (_, index) => {
    const n = index + 1;
    const header = n === 1 ? HDR_FIRST : n === rules.pageCount ? HDR_LAST : HDR_MID;
    const arabic = n > 1 && n < rules.pageCount ? `<span class="ar">${ARABIC_MID}</span>` : '';
    const footer = n % 2 === 1 ? FTR_ODD : FTR_EVEN;
    const demo = n >= rules.runningFrom ? `<div class="demo">${DEMO_RUN}</div>` : '';
    return `<section class="sheet"><div class="hdr"><span>${header}</span>${arabic}</div>${demo}<div class="ftr">${footer} Page ${String(n)} of ${String(rules.pageCount)}</div></section>`;
  }).join('');
  const css = `${BASE}
@page{size:A4;margin:0}
.sheet{position:relative;width:210mm;height:297mm;break-after:page;overflow:hidden}
.hdr{position:absolute;top:12mm;left:15mm;right:15mm;display:flex;justify-content:space-between;font-size:8pt}
.ar{font-family:'DS Sans Arabic',sans-serif;direction:rtl}
.demo{position:absolute;top:22mm;left:15mm;right:15mm;font-size:10pt;font-weight:700}
.ftr{position:absolute;bottom:12mm;left:0;right:0;text-align:center;font-size:8pt}`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${PRELOAD}${pages}</body></html>`;
}
