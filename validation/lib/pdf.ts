import { chromium, type Browser, type Page } from 'playwright';

export type PdfOptions = NonNullable<Parameters<Page['pdf']>[0]>;

export interface PdfResult {
  readonly pdf: Buffer;
  readonly renderMs: number;
}

export async function withBrowser<T>(work: (browser: Browser) => Promise<T>): Promise<T> {
  const browser = await chromium.launch();
  try {
    return await work(browser);
  } finally {
    await browser.close();
  }
}

export async function renderPdf(
  browser: Browser,
  html: string,
  options: PdfOptions,
): Promise<PdfResult> {
  const started = performance.now();
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const pdf = await page.pdf(options);
    return { pdf, renderMs: performance.now() - started };
  } finally {
    await context.close();
  }
}
