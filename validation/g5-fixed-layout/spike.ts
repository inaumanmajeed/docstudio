import type { Browser } from 'playwright';
import { loadPdf, pageItems, pageSizePt, rasterize, type Raster } from '../lib/pdf-inspect.js';
import { renderPdf } from '../lib/pdf.js';
import { finish, newResult, record, saveArtifact, type GateResult } from '../lib/result.js';
import { buildDocument, MIRROR, RECTS, ROTATED, TEXT, Z_HIGH, Z_LOW } from './document.js';

const DPI = 300;
const TOLERANCE_MM = 0.5;

interface BoxMm {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

function findBox(
  raster: Raster,
  color: readonly [number, number, number],
  pxPerMm: number,
): BoxMm | undefined {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -1;
  let maxY = -1;
  const { width, height, rgba } = raster;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const d =
        Math.abs((rgba[i] ?? 0) - color[0]) +
        Math.abs((rgba[i + 1] ?? 0) - color[1]) +
        Math.abs((rgba[i + 2] ?? 0) - color[2]);
      if (d < 60) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return undefined;
  return {
    left: minX / pxPerMm,
    top: minY / pxPerMm,
    right: (maxX + 1) / pxPerMm,
    bottom: (maxY + 1) / pxPerMm,
  };
}

function maxDelta(box: BoxMm, expected: BoxMm): number {
  return Math.max(
    Math.abs(box.left - expected.left),
    Math.abs(box.top - expected.top),
    Math.abs(box.right - expected.right),
    Math.abs(box.bottom - expected.bottom),
  );
}

function pixelAt(
  raster: Raster,
  xMm: number,
  yMm: number,
  pxPerMm: number,
): [number, number, number] {
  const x = Math.round(xMm * pxPerMm);
  const y = Math.round(yMm * pxPerMm);
  const i = (y * raster.width + x) * 4;
  return [raster.rgba[i] ?? 0, raster.rgba[i + 1] ?? 0, raster.rgba[i + 2] ?? 0];
}

export async function runG5(browser: Browser): Promise<GateResult> {
  const result = newResult('g5-fixed-layout');
  const rendered = await renderPdf(browser, buildDocument(), {
    preferCSSPageSize: true,
    printBackground: true,
  });
  saveArtifact(result.gate, 'g5-fixed.pdf', rendered.pdf);
  const pdf = await loadPdf(rendered.pdf);
  record(
    result,
    'fixed document is exactly two pages (one per fixed region)',
    pdf.pageCount === 2,
    `${String(pdf.pageCount)} pages`,
  );

  const [widthPt, heightPt] = await pageSizePt(pdf, 1);
  const widthMm = (widthPt * 25.4) / 72;
  const heightMm = (heightPt * 25.4) / 72;
  result.metrics['pageWidthMm'] = Number(widthMm.toFixed(3));
  result.metrics['pageHeightMm'] = Number(heightMm.toFixed(3));
  record(
    result,
    'A4 landscape page size within 0.5 mm of nominal',
    Math.abs(widthMm - 297) <= TOLERANCE_MM && Math.abs(heightMm - 210) <= TOLERANCE_MM,
    `${widthMm.toFixed(2)} x ${heightMm.toFixed(2)} mm`,
  );

  const p1 = await rasterize(pdf, 1, DPI);
  saveArtifact(result.gate, 'page-1-300dpi.png', p1.png);
  const pxPerMm = p1.width / widthMm;

  let worst = 0;
  for (const r of RECTS) {
    const box = findBox(p1, r.color, pxPerMm);
    const expected: BoxMm = { left: r.x, top: r.y, right: r.x + r.w, bottom: r.y + r.h };
    const delta = box === undefined ? Infinity : maxDelta(box, expected);
    worst = Math.max(worst, delta);
    record(
      result,
      `${r.name} position and size within ${String(TOLERANCE_MM)} mm`,
      delta <= TOLERANCE_MM,
      `max edge delta ${delta.toFixed(3)} mm`,
    );
  }

  const half = {
    w:
      (ROTATED.w / 2) * Math.cos((ROTATED.degrees * Math.PI) / 180) +
      (ROTATED.h / 2) * Math.sin((ROTATED.degrees * Math.PI) / 180),
    h:
      (ROTATED.w / 2) * Math.sin((ROTATED.degrees * Math.PI) / 180) +
      (ROTATED.h / 2) * Math.cos((ROTATED.degrees * Math.PI) / 180),
  };
  const cx = ROTATED.x + ROTATED.w / 2;
  const cy = ROTATED.y + ROTATED.h / 2;
  const rotatedBox = findBox(p1, ROTATED.color, pxPerMm);
  const rotatedDelta =
    rotatedBox === undefined
      ? Infinity
      : maxDelta(rotatedBox, {
          left: cx - half.w,
          top: cy - half.h,
          right: cx + half.w,
          bottom: cy + half.h,
        });
  worst = Math.max(worst, rotatedDelta);
  record(
    result,
    `rotated (${String(ROTATED.degrees)} degrees) bounding box within ${String(TOLERANCE_MM)} mm`,
    rotatedDelta <= TOLERANCE_MM,
    `max edge delta ${rotatedDelta.toFixed(3)} mm`,
  );

  const overlapX = (Z_HIGH.x + Z_LOW.x + Z_LOW.w) / 2;
  const overlapY = (Z_HIGH.y + Z_LOW.y + Z_LOW.h) / 2;
  const sample = pixelAt(p1, overlapX, overlapY, pxPerMm);
  const isHigh =
    Math.abs(sample[0] - Z_HIGH.color[0]) +
      Math.abs(sample[1] - Z_HIGH.color[1]) +
      Math.abs(sample[2] - Z_HIGH.color[2]) <
    30;
  record(
    result,
    'z-index wins over DOM order in the overlap region',
    isHigh,
    `pixel ${sample.join(',')}`,
  );

  const items = await pageItems(pdf, 1);
  const textItem = items.find((i) => i.text.includes(TEXT.label));
  const textXmm = textItem === undefined ? Number.NaN : (textItem.x * 25.4) / 72;
  const textDelta = Math.abs(textXmm - TEXT.x);
  worst = Math.max(worst, textDelta);
  record(
    result,
    `text origin x within ${String(TOLERANCE_MM)} mm`,
    textDelta <= TOLERANCE_MM,
    `x ${textXmm.toFixed(3)} mm, expected ${String(TEXT.x)} mm`,
  );
  const baselineFromTopMm =
    textItem === undefined ? Number.NaN : heightMm - (textItem.y * 25.4) / 72;
  const lineBoxBottom = TEXT.y + (TEXT.sizePt * 25.4) / 72;
  record(
    result,
    'text baseline lies inside its one-line box',
    baselineFromTopMm > TEXT.y && baselineFromTopMm <= lineBoxBottom + 0.5,
    `baseline ${baselineFromTopMm.toFixed(2)} mm in [${String(TEXT.y)}, ${lineBoxBottom.toFixed(2)}]`,
  );

  const p2 = await rasterize(pdf, 2, DPI);
  saveArtifact(result.gate, 'page-2-300dpi.png', p2.png);
  const mirrored = findBox(p2, MIRROR.mirrored.color, pxPerMm);
  const mirroredExpected: BoxMm = {
    left: 297 - MIRROR.mirrored.x - MIRROR.mirrored.w,
    top: MIRROR.mirrored.y,
    right: 297 - MIRROR.mirrored.x,
    bottom: MIRROR.mirrored.y + MIRROR.mirrored.h,
  };
  const mirroredDelta = mirrored === undefined ? Infinity : maxDelta(mirrored, mirroredExpected);
  worst = Math.max(worst, mirroredDelta);
  record(
    result,
    'mirrored element (inline-start offset in an RTL region) lands at the right edge',
    mirroredDelta <= TOLERANCE_MM,
    `max edge delta ${mirroredDelta.toFixed(3)} mm`,
  );
  const physical = findBox(p2, MIRROR.physical.color, pxPerMm);
  const physicalExpected: BoxMm = {
    left: MIRROR.physical.x,
    top: MIRROR.physical.y,
    right: MIRROR.physical.x + MIRROR.physical.w,
    bottom: MIRROR.physical.y + MIRROR.physical.h,
  };
  const physicalDelta = physical === undefined ? Infinity : maxDelta(physical, physicalExpected);
  worst = Math.max(worst, physicalDelta);
  record(
    result,
    'physical left offset is unaffected by RTL direction',
    physicalDelta <= TOLERANCE_MM,
    `max edge delta ${physicalDelta.toFixed(3)} mm`,
  );

  result.metrics['worstDeltaMm'] = Number(worst.toFixed(3));
  result.metrics['rasterDpi'] = DPI;
  return finish(result);
}
