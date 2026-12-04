import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { withBrowser, renderPdf } from '../../lib/pdf.js';
import { artifactPath, finish, newResult, record, saveArtifact } from '../../lib/result.js';
import { extractWithMupdf, extractWithPdfjs } from '../s2-script-text/extract.js';
import { scoreSample } from '../s2-script-text/normalize.js';
import { SAMPLES } from '../s2-script-text/samples.js';

const require = createRequire(import.meta.url);
const GATE = 'phase-7-s2b';

interface Candidate {
  readonly key: string;
  readonly family: string;
  readonly pkg: string;
  readonly file: string;
}

const CANDIDATES: readonly Candidate[] = [
  {
    key: 'noto-naskh',
    family: 'Noto Naskh Arabic',
    pkg: 'noto-naskh-arabic',
    file: 'noto-naskh-arabic-arabic-400-normal.woff2',
  },
  { key: 'amiri', family: 'Amiri', pkg: 'amiri', file: 'amiri-arabic-400-normal.woff2' },
  {
    key: 'scheherazade',
    family: 'Scheherazade New',
    pkg: 'scheherazade-new',
    file: 'scheherazade-new-arabic-400-normal.woff2',
  },
  { key: 'lateef', family: 'Lateef', pkg: 'lateef', file: 'lateef-arabic-400-normal.woff2' },
  { key: 'cairo', family: 'Cairo', pkg: 'cairo', file: 'cairo-arabic-400-normal.woff2' },
  {
    key: 'plex-arabic',
    family: 'IBM Plex Sans Arabic',
    pkg: 'ibm-plex-sans-arabic',
    file: 'ibm-plex-sans-arabic-arabic-400-normal.woff2',
  },
];

function faceCss(candidate: Candidate): string {
  const manifest = require.resolve(`@fontsource/${candidate.pkg}/package.json`);
  const bytes = readFileSync(join(dirname(manifest), 'files', candidate.file));
  return `@font-face{font-family:'${candidate.family}';src:url(data:font/woff2;base64,${bytes.toString('base64')}) format('woff2')}`;
}

function documentFor(candidate: Candidate): string {
  const pages = SAMPLES.map(
    (sample) => `<section lang="${sample.lang}" dir="rtl"><p>${sample.text}</p></section>`,
  ).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${faceCss(candidate)}
@page{size:A4;margin:20mm}
html{font-family:'${candidate.family}',sans-serif;font-size:16pt;line-height:1.8}
body{margin:0}section{break-after:page}section:last-child{break-after:auto}p{margin:0}
</style></head><body>${pages}</body></html>`;
}

const result = newResult(GATE);
const rows: Record<string, unknown>[] = [];
await withBrowser(async (browser) => {
  for (const candidate of CANDIDATES) {
    const { pdf } = await renderPdf(browser, documentFor(candidate), {
      preferCSSPageSize: true,
      printBackground: true,
    });
    saveArtifact(GATE, `${candidate.key}.pdf`, pdf);
    const pdfjs = await extractWithPdfjs(pdf);
    const mupdf = extractWithMupdf(artifactPath(GATE, `${candidate.key}.pdf`));
    const score = (pages: readonly string[] | undefined, lang: 'ar' | 'ur') => {
      if (pages === undefined) return undefined;
      const scores = SAMPLES.flatMap((sample, index) =>
        sample.lang === lang ? [scoreSample(sample.text, pages[index] ?? '')] : [],
      );
      const mean = (pick: (s: (typeof scores)[number]) => number) =>
        scores.reduce((sum, s) => sum + pick(s), 0) / scores.length;
      return {
        wordRecall: Number(mean((s) => s.wordRecall).toFixed(2)),
        letterRecall: Number(mean((s) => s.letterRecall).toFixed(2)),
        nulShare: Number(mean((s) => s.nulShare).toFixed(2)),
        order: Number(mean((s) => s.bestOrderSimilarity).toFixed(2)),
        exact: scores.filter((s) => s.exact).length,
      };
    };
    const row = {
      font: candidate.key,
      arabic: { pdfjs: score(pdfjs, 'ar'), mupdf: score(mupdf, 'ar') },
      urdu: { pdfjs: score(pdfjs, 'ur'), mupdf: score(mupdf, 'ur') },
    };
    rows.push(row);
    console.log(JSON.stringify(row));
  }
});
writeFileSync(artifactPath(GATE, 'rows.json'), `${JSON.stringify(rows, null, 2)}\n`);
record(result, 'font candidates scored', true, `${String(rows.length)} fonts`);
finish(result);
