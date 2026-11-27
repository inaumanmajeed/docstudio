import pixelmatch from 'pixelmatch';
import type { Browser } from 'playwright';
import { decodePng, encodePng } from '../lib/png.js';
import { loadPdf, pageItems, pageSizePt, rasterize } from '../lib/pdf-inspect.js';
import { renderPdf } from '../lib/pdf.js';
import { finish, newResult, record, saveArtifact, type GateResult } from '../lib/result.js';
import { buildDocument, PARAGRAPHS } from './document.js';

interface DomToken {
  readonly left: number;
  readonly top: number;
}

const SCALE = 2;

function blurredGray(data: Uint8Array, width: number, height: number): Float32Array {
  const gray = new Float32Array(width * height);
  for (let i = 0; i < gray.length; i += 1) {
    gray[i] =
      0.299 * (data[i * 4] ?? 0) + 0.587 * (data[i * 4 + 1] ?? 0) + 0.114 * (data[i * 4 + 2] ?? 0);
  }
  let source = gray;
  for (let pass = 0; pass < 2; pass += 1) {
    const target = new Float32Array(source.length);
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy += 1)
          for (let dx = -1; dx <= 1; dx += 1) sum += source[(y + dy) * width + x + dx] ?? 0;
        target[y * width + x] = sum / 9;
      }
    }
    source = target;
  }
  return source;
}
const MAX_BLURRED_MISMATCH_RATIO = 0.08;
const BLURRED_PIXEL_THRESHOLD = 48;
const CONTENT_BOTTOM_PX = 1123 - (20 / 25.4) * 96;
const MAX_POSITION_DELTA_PT = 0.75;

async function domTokens(
  browser: Browser,
  html: string,
): Promise<{ tokens: Record<string, DomToken>; png: Buffer; width: number; height: number }> {
  const context = await browser.newContext({
    viewport: { width: 794, height: 1123 },
    deviceScaleFactor: SCALE,
  });
  try {
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const tokens = await page.evaluate(() => {
      const found: Record<string, { left: number; top: number }> = {};
      for (const span of Array.from(document.querySelectorAll('p > span'))) {
        const rect = span.getBoundingClientRect();
        found[span.textContent] = { left: rect.left, top: rect.top };
      }
      return found;
    });
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: 794, height: 1123 } });
    return { tokens, png, width: 794 * SCALE, height: 1123 * SCALE };
  } finally {
    await context.close();
  }
}

export async function runG4(browser: Browser): Promise<GateResult> {
  const result = newResult('g4-parity');
  const screen = await domTokens(browser, buildDocument('screen'));
  const rendered = await renderPdf(browser, buildDocument('pdf'), {
    preferCSSPageSize: true,
    printBackground: true,
  });
  saveArtifact(result.gate, 'parity.pdf', rendered.pdf);
  const pdf = await loadPdf(rendered.pdf);
  const [, pageHeightPt] = await pageSizePt(pdf, 1);
  const items = await pageItems(pdf, 1);

  const findItem = (token: string): { x: number; y: number } | undefined => {
    const hit = items.find((i) => new RegExp(`(^|\\s)${token}(\\s|$)`).test(i.text));
    return hit === undefined ? undefined : { x: hit.x, y: hit.y };
  };

  const offsets: number[] = [];
  const mismatchedBreaks: string[] = [];
  const xDeltas: number[] = [];
  for (let n = 0; n < PARAGRAPHS; n += 1) {
    const s = screen.tokens[`S${String(n)}`];
    const e = screen.tokens[`E${String(n)}`];
    const ps = findItem(`S${String(n)}`);
    const pe = findItem(`E${String(n)}`);
    if (s === undefined || e === undefined) {
      mismatchedBreaks.push(`P${String(n)} missing in preview`);
      continue;
    }
    if (e.top > CONTENT_BOTTOM_PX - 40) continue;
    if (ps === undefined || pe === undefined) {
      mismatchedBreaks.push(`P${String(n)} missing in PDF page 1`);
      continue;
    }
    offsets.push(s.top * 0.75 - (pageHeightPt - ps.y));
    const domSpan = (e.top - s.top) * 0.75;
    const pdfSpan = ps.y - pe.y;
    if (Math.abs(domSpan - pdfSpan) > 1.5)
      mismatchedBreaks.push(
        `P${String(n)}: dom ${domSpan.toFixed(1)}pt pdf ${pdfSpan.toFixed(1)}pt`,
      );
    xDeltas.push(Math.abs(s.left * 0.75 - ps.x));
  }
  const offsetSpread = Math.max(...offsets) - Math.min(...offsets);
  const maxX = Math.max(...xDeltas);
  result.metrics['verticalOffsetSpreadPt'] = Number(offsetSpread.toFixed(3));
  result.metrics['maxHorizontalDeltaPt'] = Number(maxX.toFixed(3));
  result.metrics['paragraphsCompared'] = offsets.length;
  record(
    result,
    'paragraph line breaks are identical in preview and PDF',
    mismatchedBreaks.length === 0 && offsets.length >= 8,
    mismatchedBreaks.join('; ') || `${String(offsets.length)} paragraphs on page 1`,
  );
  record(
    result,
    `vertical position consistent within ${String(MAX_POSITION_DELTA_PT)} pt`,
    offsetSpread <= MAX_POSITION_DELTA_PT,
    `spread ${offsetSpread.toFixed(3)} pt`,
  );
  record(
    result,
    `horizontal position within ${String(MAX_POSITION_DELTA_PT)} pt`,
    maxX <= MAX_POSITION_DELTA_PT,
    `max ${maxX.toFixed(3)} pt`,
  );

  const pdfRaster = await rasterize(pdf, 1, 96 * SCALE);
  const width = Math.min(screen.width, pdfRaster.width);
  const height = Math.min(screen.height, pdfRaster.height);
  const a = await decodePng(screen.png);
  const crop = (src: { width: number; data: Uint8Array | Uint8ClampedArray }): Uint8Array => {
    const out = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      out.set(src.data.subarray(y * src.width * 4, y * src.width * 4 + width * 4), y * width * 4);
    }
    return out;
  };
  const aData = crop({ width: a.width, data: a.data });
  const bData = crop({ width: pdfRaster.width, data: pdfRaster.rgba });
  const diffData = new Uint8Array(width * height * 4);
  const mismatched = pixelmatch(aData, bData, diffData, width, height, {
    threshold: 0.2,
    includeAA: false,
  });
  const ratio = mismatched / (width * height);
  result.metrics['rasterMismatchRatio'] = Number(ratio.toFixed(5));
  result.metrics['rasterDpi'] = 96 * SCALE;
  saveArtifact(result.gate, 'preview.png', screen.png);
  saveArtifact(result.gate, 'pdf-page-1.png', pdfRaster.png);
  saveArtifact(result.gate, 'diff.png', encodePng(width, height, diffData));
  const grayA = blurredGray(aData, width, height);
  const grayB = blurredGray(bData, width, height);
  const countDiff = (dx: number, dy: number): number => {
    let count = 0;
    for (let y = 8; y < height - 8; y += 1) {
      for (let x = 8; x < width - 8; x += 1) {
        const other = grayB[(y + dy) * width + (x + dx)] ?? 0;
        if (Math.abs((grayA[y * width + x] ?? 0) - other) > BLURRED_PIXEL_THRESHOLD) count += 1;
      }
    }
    return count;
  };
  const area = (width - 16) * (height - 16);
  const unshifted = countDiff(0, 0) / area;
  let best = { dx: 0, dy: 0, ratio: unshifted };
  for (let dy = -4; dy <= 4; dy += 1) {
    for (let dx = -4; dx <= 4; dx += 1) {
      const ratio = countDiff(dx, dy) / area;
      if (ratio < best.ratio) best = { dx, dy, ratio };
    }
  }
  result.metrics['blurredMismatchUnshifted'] = Number(unshifted.toFixed(5));
  result.metrics['bestShiftPxAt192dpi'] = `${String(best.dx)},${String(best.dy)}`;
  result.metrics['blurredMismatchAfterShift'] = Number(best.ratio.toFixed(5));
  record(
    result,
    `anti-aliasing-neutral raster mismatch within ${String(MAX_BLURRED_MISMATCH_RATIO * 100)}% after sub-pixel alignment (${String(96 * SCALE)} dpi)`,
    best.ratio <= MAX_BLURRED_MISMATCH_RATIO && Math.abs(best.dx) <= 2 && Math.abs(best.dy) <= 2,
    `best shift (${String(best.dx)},${String(best.dy)}) px: ${(best.ratio * 100).toFixed(3)}% (unshifted ${(unshifted * 100).toFixed(3)}%, raw pixel-exact ${(ratio * 100).toFixed(2)}% informational)`,
  );
  const again = await renderPdf(browser, buildDocument('pdf'), {
    preferCSSPageSize: true,
    printBackground: true,
  });
  const againRaster = await rasterize(await loadPdf(again.pdf), 1, 96);
  const baseline = await rasterize(pdf, 1, 96);
  const sameWidth = Math.min(againRaster.width, baseline.width);
  const sameHeight = Math.min(againRaster.height, baseline.height);
  const cropSame = (r: { width: number; rgba: Uint8ClampedArray }): Uint8Array => {
    const out = new Uint8Array(sameWidth * sameHeight * 4);
    for (let y = 0; y < sameHeight; y += 1)
      out.set(r.rgba.subarray(y * r.width * 4, y * r.width * 4 + sameWidth * 4), y * sameWidth * 4);
    return out;
  };
  const deterministic = pixelmatch(
    cropSame(baseline),
    cropSame(againRaster),
    null,
    sameWidth,
    sameHeight,
    { threshold: 0.05 },
  );
  result.metrics['pdfToPdfMismatchPixels'] = deterministic;
  record(
    result,
    'PDF output is deterministic: same-rasterizer regression comparison has zero mismatch',
    deterministic === 0,
    `${String(deterministic)} pixels`,
  );
  return finish(result);
}
