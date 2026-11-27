import { fontFaceCss } from '../lib/fonts.js';

export type Strategy = 'template' | 'fixed' | 'margin-box' | 'table-repeat';

export const HEADER_EN = 'DocStudio Header';
export const HEADER_AR = 'رأس المستند';

const FONTS = fontFaceCss(['DS Sans', 'DS Sans Arabic']);

function body(): string {
  return Array.from(
    { length: 140 },
    (_, i) =>
      `<p>BODY-LINE-${String(i + 1)} lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod</p>`,
  ).join('');
}

const PRELOAD = `<div aria-hidden="true" style="position:absolute;visibility:hidden;height:0;overflow:hidden"><span style="font-family:'DS Sans'">A</span><span style="font-family:'DS Sans Arabic'">Aأ</span></div>`;

const BASE_CSS = `${FONTS}
html { font-family: 'DS Sans', sans-serif; font-size: 10pt; line-height: 1.4; }
body { margin: 0; }
p { margin: 0 0 2mm; }`;

export function buildDocument(strategy: Strategy): string {
  const page = '@page { size: A4; margin: 25mm 15mm; }';
  if (strategy === 'template') {
    return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}${page}</style></head><body>${PRELOAD}${body()}</body></html>`;
  }
  if (strategy === 'fixed') {
    return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}${page}
.hdr { position: fixed; top: -20mm; left: 0; right: 0; display: flex; justify-content: space-between; font-size: 8pt; }
.ftr { position: fixed; bottom: -20mm; left: 0; right: 0; text-align: center; font-size: 8pt; }
.ar { font-family: 'DS Sans Arabic', sans-serif; direction: rtl; }
</style></head><body><div class="hdr"><span>${HEADER_EN}</span><span class="ar">${HEADER_AR}</span></div><div class="ftr">Page ? of ?</div>${PRELOAD}${body()}</body></html>`;
  }
  if (strategy === 'table-repeat') {
    return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}${page}
table.doc { width: 100%; border-collapse: collapse; }
thead { display: table-header-group; }
tfoot { display: table-footer-group; }
.hdr { display: flex; justify-content: space-between; font-size: 8pt; padding-bottom: 3mm; }
.ar { font-family: 'DS Sans Arabic', sans-serif; direction: rtl; }
.ftr { font-size: 8pt; text-align: center; padding-top: 3mm; }
</style></head><body>${PRELOAD}<table class="doc"><thead><tr><td><div class="hdr"><span>${HEADER_EN}</span><span class="ar">${HEADER_AR}</span></div></td></tr></thead><tfoot><tr><td><div class="ftr">Document footer</div></td></tr></tfoot><tbody><tr><td>${body()}</td></tr></tbody></table></body></html>`;
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}
@page { size: A4; margin: 25mm 15mm;
  @top-left { content: "${HEADER_EN}"; font: 8pt 'DS Sans'; }
  @top-right { content: "${HEADER_AR}"; font: 8pt 'DS Sans Arabic'; direction: rtl; }
  @bottom-center { content: "Page " counter(page) " of " counter(pages); font: 8pt 'DS Sans'; }
}</style></head><body>${PRELOAD}${body()}</body></html>`;
}

export const HEADER_TEMPLATE = `<style>${FONTS}</style><div style="font-family:'DS Sans',sans-serif;font-size:8pt;width:100%;padding:0 15mm;display:flex;justify-content:space-between;box-sizing:border-box"><span>${HEADER_EN}</span><span style="font-family:'DS Sans Arabic',sans-serif;direction:rtl">${HEADER_AR}</span></div>`;

export const FOOTER_TEMPLATE = `<style>${FONTS}</style><div style="font-family:'DS Sans',sans-serif;font-size:8pt;width:100%;text-align:center">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`;
