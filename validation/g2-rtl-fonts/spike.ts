import type { Browser } from 'playwright';
import {
  fontReport,
  groupLines,
  loadPdf,
  pageItems,
  pageText,
  rasterize,
} from '../lib/pdf-inspect.js';
import { renderPdf } from '../lib/pdf.js';
import { finish, newResult, record, saveArtifact, type GateResult } from '../lib/result.js';
import { buildDocument, SAMPLES } from './document.js';

const IGNORED_CHARACTERS = new Set(['\u200c', '\u200d', '\u200e', '\u200f']);

function normalize(text: string): string {
  return Array.from(text.normalize('NFKC'))
    .filter((ch) => !/\s/.test(ch) && !IGNORED_CHARACTERS.has(ch))
    .join('');
}

const ARABIC_SCRIPT = /[\u0600-\u06ff\ufb50-\ufdff\ufe70-\ufeff]/g;

export async function runG2(browser: Browser): Promise<GateResult> {
  const result = newResult('g2-rtl-fonts');
  const rendered = await renderPdf(browser, buildDocument(), {
    preferCSSPageSize: true,
    printBackground: true,
  });
  saveArtifact(result.gate, 'g2-rtl.pdf', rendered.pdf);
  const pdf = await loadPdf(rendered.pdf);
  result.metrics['pages'] = pdf.pageCount;
  result.metrics['renderMs'] = Math.round(rendered.renderMs);

  const fonts = fontReport(rendered.pdf);
  result.metrics['fonts'] = fonts.baseFonts.join(',');
  record(
    result,
    'all fonts are embedded subsets',
    fonts.allSubsetEmbedded,
    fonts.baseFonts.join(', '),
  );
  for (const family of ['NotoSansArabic', 'NotoNaskhArabic', 'NotoNastaliqUrdu', 'NotoSans']) {
    record(
      result,
      `font ${family} is embedded`,
      fonts.baseFonts.some((f) => f.includes(family)),
    );
  }

  const pages: string[] = [];
  for (let p = 1; p <= pdf.pageCount; p += 1) pages.push(await pageText(pdf, p));
  const all = normalize(pages.join(' '));

  record(result, 'no replacement characters in extracted text', !pages.join('').includes('�'));

  const expectedLetters = Object.values(SAMPLES).join('').match(ARABIC_SCRIPT)?.length ?? 0;
  const extractedLetters = pages.join('').match(ARABIC_SCRIPT)?.length ?? 0;
  const lossyExtraction = !all.includes(normalize(SAMPLES.arabicShort));
  result.metrics['arabicExtractionLossy'] = lossyExtraction;
  result.metrics['arabicLettersExpected'] = expectedLetters;
  result.metrics['arabicLettersExtracted'] = extractedLetters;
  record(
    result,
    'Arabic-script text is present in the extracted text layer (visual order, presentation forms)',
    extractedLetters > expectedLetters * 0.6,
    `${String(extractedLetters)} letters extracted for ${String(expectedLetters)} expected; exact logical match: ${String(!lossyExtraction)}`,
  );

  const mixedTokens = ['INV-1001', '1,250.50', 'AliAhmed'];
  const missingTokens = mixedTokens.filter((t) => !all.includes(t));
  record(
    result,
    'Latin and numeric tokens inside RTL text stay intact',
    missingTokens.length === 0,
    missingTokens.join(','),
  );

  const firstItems = await pageItems(pdf, 1);
  const marginLeft = (20 / 25.4) * 72;
  const marginRight = 595 - marginLeft;
  const lines = groupLines(firstItems);
  const overflow = lines.filter((l) => {
    const minX = Math.min(...l.map((i) => i.x));
    const maxX = Math.max(...l.map((i) => i.x + i.width));
    return minX < marginLeft - 6 || maxX > marginRight + 6;
  });
  record(
    result,
    'no line overflows the page margins',
    overflow.length === 0,
    `${String(overflow.length)} overflowing`,
  );

  const arabicLines = lines.filter((l) =>
    /[\u0600-\u06ff\ufb50-\ufeff]/.test(l.map((i) => i.text).join('')),
  );
  const flushRight = arabicLines.filter((l) => {
    const right = Math.max(...l.map((i) => i.x + i.width));
    return Math.abs(right - (marginRight - (2 / 25.4) * 72)) < 14;
  }).length;
  record(
    result,
    'RTL paragraphs are aligned to the right edge',
    arabicLines.length > 0 && flushRight / arabicLines.length > 0.5,
    `${String(flushRight)}/${String(arabicLines.length)} lines flush right`,
  );

  const secondItems = await pageItems(pdf, 2);
  const secondText = normalize(secondItems.map((i) => i.text).join(' '));
  const isolatedOk = secondText.includes('2031-12-05');
  const plainReversed = secondText.includes('06-01-2032') && !secondText.includes('2032-01-06');
  result.metrics['isolatedDateIntact'] = isolatedOk;
  result.metrics['unisolatedDateVisuallyReversed'] = plainReversed;
  record(
    result,
    'bidi isolation keeps a hyphenated date intact; without it the date reverses visually',
    isolatedOk && plainReversed,
    `isolated intact: ${String(isolatedOk)}, plain reversed: ${String(plainReversed)}`,
  );

  const lastItems = await pageItems(pdf, pdf.pageCount);
  const ten = lastItems.find((i) => i.text.trim() === '10');
  const price = lastItems.find((i) => i.text.trim() === '4.75');
  const rowNames = lastItems.filter(
    (i) =>
      ten !== undefined && Math.abs(i.y - ten.y) < 3 && /[\u0600-\u06ff\ufb50-\ufeff]/.test(i.text),
  );
  const nameX = rowNames.length > 0 ? Math.max(...rowNames.map((i) => i.x)) : Number.NaN;
  record(
    result,
    'RTL table mirrors column order (name rightmost, then quantity, then price)',
    ten !== undefined &&
      price !== undefined &&
      !Number.isNaN(nameX) &&
      price.x < ten.x &&
      ten.x < nameX,
    `price x=${price?.x.toFixed(0) ?? '?'} < quantity x=${ten?.x.toFixed(0) ?? '?'} < name x=${nameX.toFixed(0)}`,
  );

  for (let p = 1; p <= pdf.pageCount; p += 1) {
    const raster = await rasterize(pdf, p, 110);
    saveArtifact(result.gate, `page-${String(p)}.png`, raster.png);
  }
  return finish(result);
}
