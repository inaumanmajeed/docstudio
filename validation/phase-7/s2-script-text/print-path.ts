import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { Browser } from 'playwright';
import { compile } from '../../../src/core/index.js';
import { createFontRegistry, render, type FontRegistry } from '../../../src/render/index.js';
import { pageItems, loadPdf } from '../../lib/pdf-inspect.js';
import { renderPdf } from '../../lib/pdf.js';
import { record, saveArtifact, type GateResult } from '../../lib/result.js';

const GATE = 'phase-7-s2';
const require = createRequire(import.meta.url);
const ARABIC_LETTER = /[؀-ۿ]/u;
const ARABIC_RANGE = 'U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFC';
const LATIN_RANGE = 'U+0000-00FF,U+2000-206F';

function fontRegistry(): FontRegistry {
  const registry = createFontRegistry();
  const root = dirname(require.resolve('@fontsource/noto-sans-arabic/package.json'));
  const faces: readonly [string, string][] = [
    ['noto-sans-arabic-arabic-400-normal.woff2', ARABIC_RANGE],
    ['noto-sans-arabic-latin-400-normal.woff2', LATIN_RANGE],
  ];
  for (const [file, unicodeRange] of faces) {
    const problem = registry.register({
      family: 'DS Sans Arabic',
      weight: 400,
      format: 'woff2',
      data: new Uint8Array(readFileSync(join(root, 'files', file))),
      unicodeRange,
    });
    if (problem !== undefined) throw new Error(problem.message);
  }
  return registry;
}

function templateWith(format: string): unknown {
  return {
    schemaVersion: '1.0.0',
    name: 'S2 page number',
    config: { page: { size: 'A4', margins: 15, direction: 'rtl' }, locale: 'ar' },
    page: {
      footer: {
        height: 12,
        children: [
          {
            id: 'pn',
            type: 'pageNumber',
            format,
            style: { fontFamily: 'DS Sans Arabic', fontSize: 10, textAlign: 'center' },
          },
        ],
      },
    },
    body: Array.from({ length: 110 }, (_, index) => ({
      id: `line${String(index)}`,
      type: 'text',
      content: [`Body line ${String(index + 1)}`],
      style: { fontFamily: 'DS Sans Arabic' },
    })),
  };
}

function pageRuleOf(html: string): string {
  const start = html.indexOf('@page');
  if (start === -1) return '';
  let depth = 0;
  for (let index = html.indexOf('{', start); index < html.length; index += 1) {
    if (html[index] === '{') depth += 1;
    if (html[index] === '}') {
      depth -= 1;
      if (depth === 0) return html.slice(start, index + 1);
    }
  }
  return '';
}

async function footerTexts(pdfBytes: Buffer): Promise<string[]> {
  const pdf = await loadPdf(pdfBytes);
  const texts: string[] = [];
  for (let page = 1; page <= pdf.pageCount; page += 1) {
    const items = await pageItems(pdf, page);
    texts.push(
      items
        .filter((item) => item.y < 78)
        .map((item) => item.text)
        .join(' '),
    );
  }
  return texts;
}

export interface PrintPathCase {
  readonly format: string;
  readonly printCss: string;
  readonly printFooter: readonly string[];
  readonly pdfFooter: readonly string[];
  readonly pdfFooterWithArabicPreload: readonly string[];
  readonly preloadMarkup: string;
  readonly diagnostics: readonly string[];
}

export async function runPrintPath(browser: Browser, result: GateResult): Promise<PrintPathCase[]> {
  const fonts = fontRegistry();
  const formats = ['Page {n} of {total}', 'صفحة {n} من {total}', 'ص {n}'];
  const cases: PrintPathCase[] = [];
  for (const [index, format] of formats.entries()) {
    const compiled = compile({ template: templateWith(format), data: {} });
    if (compiled.tree === undefined) throw new Error('the template did not compile');
    const printed = render(compiled.tree, { target: 'print', lang: 'ar', fonts });
    const printPdf = await renderPdf(browser, printed.html, {
      preferCSSPageSize: true,
      printBackground: true,
    });
    saveArtifact(GATE, `page-number-print-${String(index)}.pdf`, printPdf.pdf);
    const server = render(compiled.tree, { target: 'pdf', lang: 'ar', fonts });
    const layout = server.pdf;
    if (layout === undefined) throw new Error('the pdf target produced no layout');
    const serverPdf = await renderPdf(browser, server.html, {
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: true,
      tagged: true,
      headerTemplate: layout.headerTemplate ?? '<span></span>',
      footerTemplate: layout.footerTemplate ?? '<span></span>',
    });
    saveArtifact(GATE, `page-number-pdf-${String(index)}.pdf`, serverPdf.pdf);
    const preloadMarkup = /<div class="ds-preload"[^>]*>.*?<\/div>/u.exec(server.html)?.[0] ?? '';
    const patched = server.html.replace(/(class="ds-preload"[^>]*><span[^>]*>)\./u, '$1.ص');
    const patchedPdf = await renderPdf(browser, patched, {
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: true,
      tagged: true,
      headerTemplate: layout.headerTemplate ?? '<span></span>',
      footerTemplate: layout.footerTemplate ?? '<span></span>',
    });
    saveArtifact(GATE, `page-number-pdf-arabic-preload-${String(index)}.pdf`, patchedPdf.pdf);
    const entry: PrintPathCase = {
      format,
      printCss: pageRuleOf(printed.html),
      printFooter: await footerTexts(printPdf.pdf),
      pdfFooter: await footerTexts(serverPdf.pdf),
      pdfFooterWithArabicPreload: await footerTexts(patchedPdf.pdf),
      preloadMarkup,
      diagnostics: [...compiled.diagnostics, ...printed.diagnostics, ...server.diagnostics].map(
        (item) => `${item.code} ${item.path}: ${item.message}`,
      ),
    };
    cases.push(entry);
    const wantsArabic = ARABIC_LETTER.test(format);
    const printKeeps =
      entry.printFooter.length > 0 && entry.printFooter.every((t) => ARABIC_LETTER.test(t));
    const pdfLatin = entry.pdfFooter.every((t) => /Page\s*\d+\s*of\s*\d+/.test(t));
    const pdfKeeps =
      entry.pdfFooter.length > 0 && entry.pdfFooter.every((t) => ARABIC_LETTER.test(t));
    if (wantsArabic) {
      record(
        result,
        `print target keeps Arabic page number text (${format})`,
        printKeeps,
        `css ${entry.printCss.slice(0, 230)} | footer page 1: ${entry.printFooter[0] ?? ''}`,
      );
      record(
        result,
        `pdf target keeps Arabic page number text (${format})`,
        pdfKeeps,
        `footer page 1: ${JSON.stringify(entry.pdfFooter[0] ?? '')} | preload: ${entry.preloadMarkup}`,
      );
      record(
        result,
        `pdf target footer renders when the preload span also holds an Arabic character (${format})`,
        entry.pdfFooterWithArabicPreload.every((t) => t.trim() !== ''),
        `footer page 1: ${JSON.stringify(entry.pdfFooterWithArabicPreload[0] ?? '')}`,
      );
    } else {
      record(
        result,
        `print target Latin control (${format})`,
        entry.printFooter.every((t) => /Page\s*\d+\s*of\s*\d+/.test(t)),
        `css ${entry.printCss.slice(0, 230)} | footer page 1: ${entry.printFooter[0] ?? ''}`,
      );
      record(
        result,
        `pdf target Latin control (${format})`,
        pdfLatin,
        `footer page 1: ${entry.pdfFooter[0] ?? ''}`,
      );
    }
  }
  return cases;
}
