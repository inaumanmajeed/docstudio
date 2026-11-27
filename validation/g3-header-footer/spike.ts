import type { Browser } from 'playwright';
import { fontReport, loadPdf, pageItems, pageText, rasterize } from '../lib/pdf-inspect.js';
import { renderPdf } from '../lib/pdf.js';
import { finish, newResult, record, saveArtifact, type GateResult } from '../lib/result.js';
import {
  buildDocument,
  FOOTER_TEMPLATE,
  HEADER_EN,
  HEADER_TEMPLATE,
  type Strategy,
} from './document.js';

interface StrategyReport {
  readonly strategy: Strategy;
  readonly pages: number;
  readonly headerOnAllPages: boolean;
  readonly arabicHeaderOnAllPages: boolean;
  readonly pageXofYCorrect: boolean;
  readonly bundledFontsOnly: boolean;
  readonly fonts: string[];
  readonly firstBodyY: number;
}

const ARABIC = /[\u0600-\u06ff\ufb50-\ufeff]/;

async function evaluate(
  browser: Browser,
  strategy: Strategy,
  result: GateResult,
): Promise<StrategyReport> {
  const html = buildDocument(strategy);
  const options =
    strategy === 'template'
      ? {
          preferCSSPageSize: true,
          printBackground: true,
          displayHeaderFooter: true,
          headerTemplate: HEADER_TEMPLATE,
          footerTemplate: FOOTER_TEMPLATE,
        }
      : { preferCSSPageSize: true, printBackground: true };
  const { pdf: bytes } = await renderPdf(browser, html, options);
  saveArtifact(result.gate, `${strategy}.pdf`, bytes);
  const pdf = await loadPdf(bytes);
  let headerOnAll = true;
  let arabicOnAll = true;
  let numbersOk = true;
  let firstBodyY = Number.NaN;
  for (let p = 1; p <= pdf.pageCount; p += 1) {
    const text = await pageText(pdf, p);
    const items = await pageItems(pdf, p);
    if (!text.includes(HEADER_EN)) headerOnAll = false;
    const bodyTop = Math.max(
      ...items.filter((i) => i.text.includes('BODY-LINE')).map((i) => i.y),
      0,
    );
    const top = items.filter((i) => i.y > bodyTop + 2);
    if (!top.some((i) => ARABIC.test(i.text))) arabicOnAll = false;
    if (!new RegExp(`Page\\s*${String(p)}\\s*of\\s*${String(pdf.pageCount)}`).test(text))
      numbersOk = false;
    if (p === 2) {
      const body = items.filter((i) => i.text.includes('BODY-LINE'));
      firstBodyY = Math.max(...body.map((i) => i.y));
    }
    if (p === 2)
      saveArtifact(result.gate, `${strategy}-page-2.png`, (await rasterize(pdf, p, 72)).png);
  }
  const fonts = fontReport(bytes);
  return {
    strategy,
    pages: pdf.pageCount,
    headerOnAllPages: headerOnAll,
    arabicHeaderOnAllPages: arabicOnAll,
    pageXofYCorrect: numbersOk,
    bundledFontsOnly: fonts.allSubsetEmbedded && fonts.baseFonts.every((f) => /Noto/.test(f)),
    fonts: fonts.baseFonts,
    firstBodyY,
  };
}

export async function runG3(browser: Browser): Promise<GateResult> {
  const result = newResult('g3-header-footer');
  result.metrics['chromium'] = browser.version();
  const reports: StrategyReport[] = [];
  for (const strategy of ['template', 'fixed', 'margin-box', 'table-repeat'] as const) {
    reports.push(await evaluate(browser, strategy, result));
  }
  saveArtifact(result.gate, 'strategies.json', `${JSON.stringify(reports, null, 2)}\n`);
  for (const r of reports) {
    result.metrics[`${r.strategy}.pageXofY`] = r.pageXofYCorrect;
    result.metrics[`${r.strategy}.bundledFontsOnly`] = r.bundledFontsOnly;
    result.metrics[`${r.strategy}.arabicHeader`] = r.arabicHeaderOnAllPages;
    result.metrics[`${r.strategy}.firstBodyY`] = Number(r.firstBodyY.toFixed(1));
  }
  const template = reports.find((r) => r.strategy === 'template');
  const fixed = reports.find((r) => r.strategy === 'fixed');
  const box = reports.find((r) => r.strategy === 'margin-box');
  const tableRepeat = reports.find((r) => r.strategy === 'table-repeat');
  record(result, 'template strategy: header on every page', template?.headerOnAllPages === true);
  record(
    result,
    'template strategy: RTL header on every page',
    template?.arabicHeaderOnAllPages === true,
  );
  record(result, 'template strategy: "Page X of Y" correct', template?.pageXofYCorrect === true);
  record(
    result,
    'template strategy: only bundled fonts embedded',
    template?.bundledFontsOnly === true,
    template?.fonts.join(', ') ?? '',
  );
  record(
    result,
    'fixed strategy paints nothing in the margin area (informational)',
    fixed?.headerOnAllPages === false,
    'negative offsets are clipped in print',
  );
  record(
    result,
    'fixed strategy cannot produce a real "Page X of Y" (informational)',
    fixed?.pageXofYCorrect === false,
    'counters unavailable outside margin boxes',
  );
  record(
    result,
    'margin-box strategy: header on every page',
    box?.headerOnAllPages === true,
    `chromium ${browser.version()}`,
  );
  record(result, 'margin-box strategy: "Page X of Y" correct', box?.pageXofYCorrect === true);
  record(
    result,
    'margin-box strategy: RTL header on every page',
    box?.arabicHeaderOnAllPages === true,
  );
  record(
    result,
    'table-repeat strategy: header on every page',
    tableRepeat?.headerOnAllPages === true,
  );
  record(
    result,
    'table-repeat strategy: RTL header on every page',
    tableRepeat?.arabicHeaderOnAllPages === true,
  );
  record(
    result,
    'table-repeat strategy: only bundled fonts embedded',
    tableRepeat?.bundledFontsOnly === true,
    tableRepeat?.fonts.join(', ') ?? '',
  );
  const sameBody = reports
    .filter((r) => r.strategy !== 'table-repeat')
    .every((r) => Math.abs(r.firstBodyY - (template?.firstBodyY ?? 0)) < 1);
  record(
    result,
    'body layout is identical across strategies',
    sameBody,
    reports
      .filter((r) => r.strategy !== 'table-repeat')
      .map((r) => r.firstBodyY.toFixed(1))
      .join(' / '),
  );
  return finish(result);
}
