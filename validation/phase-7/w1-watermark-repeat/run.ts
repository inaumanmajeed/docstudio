import { loadPdf, pageText } from '../../lib/pdf-inspect.js';
import { renderPdf, withBrowser } from '../../lib/pdf.js';
import { finish, newResult, record, saveArtifact } from '../../lib/result.js';

const GATE = 'phase-7-w1-watermark-repeat';
const PAGE_COUNT = 6;
const MARK = 'WATERMARK-SPIKE-MARK';

function pageSection(index: number): string {
  const isLast = index === PAGE_COUNT - 1;
  return `<section style="height:270mm;${isLast ? '' : 'break-after:page;'}">Body page ${String(index + 1)} content</section>`;
}

function html(): string {
  const sections = Array.from({ length: PAGE_COUNT }, (_, i) => pageSection(i)).join('');
  const watermark = `<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;opacity:0.12;transform:rotate(-30deg);font:24pt Helvetica,Arial,sans-serif;white-space:nowrap">${MARK}</div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}@page{size:A4;margin:10mm}html,body{margin:0;padding:0}section{display:block}</style></head><body>${watermark}${sections}</body></html>`;
}

const result = newResult(GATE);
await withBrowser(async (browser) => {
  const rendered = await renderPdf(browser, html(), {
    preferCSSPageSize: true,
    printBackground: true,
  });
  saveArtifact(GATE, 'watermark.pdf', rendered.pdf);
  const doc = await loadPdf(rendered.pdf);
  record(
    result,
    'produces the expected page count',
    doc.pageCount === PAGE_COUNT,
    String(doc.pageCount),
  );
  const toCheck = [1, Math.ceil(PAGE_COUNT / 2), PAGE_COUNT];
  for (const pageNumber of toCheck) {
    const text = await pageText(doc, pageNumber);
    record(
      result,
      `watermark text repeats on page ${String(pageNumber)} of ${String(PAGE_COUNT)}`,
      text.includes(MARK),
      text.slice(0, 120),
    );
    record(
      result,
      `body content for page ${String(pageNumber)} is still present alongside the watermark`,
      text.includes(`Body page ${String(pageNumber)} content`),
      text.slice(0, 120),
    );
  }
});
finish(result);
