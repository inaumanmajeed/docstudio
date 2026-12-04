import type { Browser } from 'playwright';
import { fontFaceCss } from '../../lib/fonts.js';
import { fontReport, loadPdf, rasterize } from '../../lib/pdf-inspect.js';
import { renderPdf } from '../../lib/pdf.js';
import { artifactPath, record, saveArtifact, type GateResult } from '../../lib/result.js';
import {
  extractWithMupdf,
  extractWithPdfjs,
  scanToUnicode,
  type ToUnicodeStats,
} from './extract.js';
import { scoreSample, type SampleScore } from './normalize.js';
import { FONT_CASES, SAMPLES, VARIANTS, type FontCase, type Variant } from './samples.js';

const GATE = 'phase-7-s2';

function documentFor(font: FontCase, variant: Variant): string {
  const faces = fontFaceCss(font.bundled === undefined ? ['DS Sans'] : [font.bundled, 'DS Sans']);
  const pages = SAMPLES.map(
    (sample) => `<section lang="${sample.lang}" dir="rtl"><p>${sample.text}</p></section>`,
  ).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${faces}
@page{size:A4;margin:20mm}
html{font-family:'${font.family}','DS Sans',sans-serif;font-size:16pt;line-height:${String(font.lineHeight)};${variant.css}}
body{margin:0}
section{break-after:page}
section:last-child{break-after:auto}
p{margin:0}
</style></head><body>${pages}</body></html>`;
}

export interface Aggregate {
  readonly exact: number;
  readonly similarity: number;
  readonly bestOrderSimilarity: number;
  readonly letterRecall: number;
  readonly wordRecall: number;
  readonly nulShare: number;
  readonly presentationShare: number;
}

function mean(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
}

function rate(flags: readonly boolean[]): number {
  return mean(flags.map((flag) => (flag ? 1 : 0)));
}

function aggregate(scores: readonly SampleScore[]): Aggregate {
  return {
    exact: rate(scores.map((s) => s.exact)),
    similarity: mean(scores.map((s) => s.similarity)),
    bestOrderSimilarity: mean(scores.map((s) => s.bestOrderSimilarity)),
    letterRecall: mean(scores.map((s) => s.letterRecall)),
    wordRecall: mean(scores.map((s) => s.wordRecall)),
    nulShare: mean(scores.map((s) => s.nulShare)),
    presentationShare: mean(scores.map((s) => s.presentationShare)),
  };
}

async function inkOfPage(pdfBytes: Buffer, page: number): Promise<Uint8ClampedArray> {
  const raster = await rasterize(await loadPdf(pdfBytes), page, 80);
  const ink = new Uint8ClampedArray(raster.width * raster.height);
  for (let index = 0; index < ink.length; index += 1) {
    ink[index] = 255 - (raster.rgba[index * 4] ?? 255);
  }
  return ink;
}

function changedShare(base: Uint8ClampedArray, other: Uint8ClampedArray): number {
  let baseInk = 0;
  let changed = 0;
  const length = Math.min(base.length, other.length);
  for (let index = 0; index < length; index += 1) {
    const a = base[index] ?? 0;
    const b = other[index] ?? 0;
    if (a > 64) baseInk += 1;
    if (Math.abs(a - b) > 64) changed += 1;
  }
  return baseInk === 0 ? 0 : changed / baseInk;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function putMetrics(
  result: GateResult,
  extractor: string,
  font: string,
  variant: string,
  agg: Aggregate,
): void {
  const base = `tl.${extractor}.${font}.${variant}`;
  result.metrics[`${base}.exact`] = round(agg.exact);
  result.metrics[`${base}.bestOrderSimilarity`] = round(agg.bestOrderSimilarity);
  result.metrics[`${base}.letterRecall`] = round(agg.letterRecall);
  result.metrics[`${base}.wordRecall`] = round(agg.wordRecall);
  result.metrics[`${base}.nulShare`] = round(agg.nulShare);
  result.metrics[`${base}.presentationShare`] = round(agg.presentationShare);
}

export interface TextLayerDetails {
  readonly aggregates: Record<string, Aggregate>;
  readonly samples: Record<
    string,
    readonly { id: string; extracted: string; score: SampleScore }[]
  >;
  readonly toUnicode: Record<string, ToUnicodeStats>;
  readonly embeddedFonts: Record<string, readonly string[]>;
}

export async function runTextLayer(
  browser: Browser,
  result: GateResult,
): Promise<TextLayerDetails> {
  const aggregates: Record<string, Aggregate> = {};
  const samples: Record<string, { id: string; extracted: string; score: SampleScore }[]> = {};
  const toUnicode: Record<string, ToUnicodeStats> = {};
  const embeddedFonts: Record<string, readonly string[]> = {};
  for (const font of FONT_CASES) {
    let baseInk: Uint8ClampedArray | undefined;
    for (const variant of VARIANTS) {
      const name = `${font.key}.${variant.key}`;
      const { pdf } = await renderPdf(browser, documentFor(font, variant), {
        preferCSSPageSize: true,
        printBackground: true,
        ...variant.pdf,
      });
      const file = `${font.key}-${variant.key}.pdf`;
      saveArtifact(GATE, file, pdf);
      if (variant.key === 'baseline') {
        toUnicode[font.key] = scanToUnicode(pdf);
        embeddedFonts[font.key] = fontReport(pdf).baseFonts;
      }
      const ink = await inkOfPage(pdf, 2);
      if (variant.key === 'baseline') baseInk = ink;
      if (baseInk !== undefined) {
        result.metrics[`tl.rasterChange.${font.key}.${variant.key}`] = round(
          changedShare(baseInk, ink),
        );
      }
      const engines: Record<string, string[] | undefined> = {
        pdfjs: await extractWithPdfjs(pdf),
        mupdf: extractWithMupdf(artifactPath(GATE, file)),
      };
      for (const [engine, pages] of Object.entries(engines)) {
        if (pages === undefined) continue;
        const scores = SAMPLES.map((sample, index) => ({
          id: sample.id,
          extracted: pages[index] ?? '',
          score: scoreSample(sample.text, pages[index] ?? ''),
        }));
        const agg = aggregate(scores.map((s) => s.score));
        aggregates[`${engine}.${name}`] = agg;
        putMetrics(result, engine, font.key, variant.key, agg);
        if (variant.key === 'baseline') samples[`${engine}.${font.key}`] = scores;
      }
    }
  }
  for (const font of FONT_CASES) {
    const stats = toUnicode[font.key];
    if (stats === undefined) continue;
    result.metrics[`tounicode.${font.key}.streams`] = stats.streams;
    result.metrics[`tounicode.${font.key}.mappings`] = stats.mappings;
    result.metrics[`tounicode.${font.key}.multiCodePoint`] = stats.multiCodePoint;
    result.metrics[`tounicode.${font.key}.presentationForms`] = stats.presentationForms;
    result.metrics[`tounicode.${font.key}.baseArabic`] = stats.baseArabic;
  }
  for (const font of FONT_CASES) {
    for (const engine of ['pdfjs', 'mupdf']) {
      const baseline = aggregates[`${engine}.${font.key}.baseline`];
      if (baseline === undefined) continue;
      const better = VARIANTS.filter((v) => {
        const other = aggregates[`${engine}.${font.key}.${v.key}`];
        return v.key !== 'baseline' && other !== undefined && other.exact > baseline.exact;
      }).map((v) => v.key);
      record(
        result,
        `text layer exact match ${font.key} ${engine}`,
        baseline.exact === 1,
        `exact ${String(round(baseline.exact))}, best order similarity ${String(round(baseline.bestOrderSimilarity))}, word recall ${String(round(baseline.wordRecall))}, nul share ${String(round(baseline.nulShare))}, variants that improve exact: ${better.length === 0 ? 'none' : better.join(', ')}`,
      );
    }
  }
  return { aggregates, samples, toUnicode, embeddedFonts };
}
