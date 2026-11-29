import { build } from 'esbuild';
import { chromium, type Browser, type Page } from 'playwright';
import type { DataSchema } from '../../src/core/index.js';
import { loadData, loadTemplate } from '../../src/designer/golden.fixture.js';

export type GoldenName = 'certificate' | 'flow-report' | 'invoice' | 'rtl-statement';

let bundleCache: Promise<string> | undefined;

function bundleHarness(): Promise<string> {
  bundleCache ??= build({
    entryPoints: ['tests/designer/harness.fixture.tsx'],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
  }).then((result) =>
    result.outputFiles
      .map((file) => file.text)
      .join('\n')
      .replaceAll('</script', '<\\/script'),
  );
  return bundleCache;
}

export async function launch(): Promise<Browser> {
  return chromium.launch();
}

export interface OpenOptions {
  readonly template: unknown;
  readonly data: unknown;
  readonly direction?: 'ltr' | 'rtl';
  readonly maxTemplateNodes?: number;
  readonly dataSchema?: DataSchema;
  readonly previewRows?: number;
  readonly library?: readonly unknown[];
  readonly mode?: 'template' | 'component';
  readonly sampleProps?: unknown;
  readonly migrations?: readonly unknown[];
  readonly readOnly?: boolean;
  readonly initialFit?: 'width' | 'page';
  readonly touch?: boolean;
  readonly catalog?: readonly unknown[];
  readonly viewport?: { readonly width: number; readonly height: number };
}

export async function openDesigner(browser: Browser, options: OpenOptions): Promise<Page> {
  const context = await browser.newContext({
    viewport: options.viewport ?? { width: 1600, height: 1000 },
    ...(options.touch === true ? { hasTouch: true } : {}),
  });
  const page = await context.newPage();
  const boot = JSON.stringify({
    template: options.template,
    data: options.data,
    direction: options.direction ?? 'ltr',
    ...(options.maxTemplateNodes === undefined
      ? {}
      : { maxTemplateNodes: options.maxTemplateNodes }),
    ...(options.dataSchema === undefined ? {} : { dataSchema: options.dataSchema }),
    ...(options.previewRows === undefined ? {} : { previewRows: options.previewRows }),
    ...(options.library === undefined ? {} : { library: options.library }),
    ...(options.mode === undefined ? {} : { mode: options.mode }),
    ...(options.sampleProps === undefined ? {} : { sampleProps: options.sampleProps }),
    ...(options.migrations === undefined ? {} : { migrations: options.migrations }),
    ...(options.readOnly === true ? { readOnly: true } : {}),
    ...(options.initialFit === undefined ? {} : { initialFit: options.initialFit }),
    ...(options.catalog === undefined ? {} : { catalog: options.catalog }),
  }).replaceAll('<', '\\u003c');
  const bundle = await bundleHarness();
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Designer</title><style>html,body{margin:0;height:100%}#root{height:100%}</style></head><body><div id="root"></div><script>window.__boot = ${boot};</script><script>${bundle}</script></body></html>`,
  );
  await page.waitForSelector('[data-testid="designer"]');
  await page.waitForFunction(() => {
    const frame = document.querySelector('iframe');
    return frame?.contentDocument?.readyState === 'complete' && frame.srcdoc.length > 0;
  });
  return page;
}

export function openGolden(
  browser: Browser,
  name: GoldenName,
  direction: 'ltr' | 'rtl' = 'ltr',
): Promise<Page> {
  return openDesigner(browser, {
    template: loadTemplate(name),
    data: loadData(name),
    direction,
  });
}

export async function waitForFrameText(page: Page, needle: string): Promise<void> {
  await page.waitForFunction((text) => {
    const doc = document.querySelector('iframe')?.contentDocument;
    const body: unknown = doc === null || doc === undefined ? null : Reflect.get(doc, 'body');
    const content: unknown =
      typeof body === 'object' && body !== null ? Reflect.get(body, 'textContent') : '';
    return typeof content === 'string' && content.includes(text);
  }, needle);
}

export async function pick(
  page: Page,
  label: string,
  option: string | { readonly label: string },
): Promise<void> {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  if (typeof option === 'string') {
    const byValue = page.locator(`[role="option"][data-value="${option}"]`);
    if ((await byValue.count()) > 0) {
      await byValue.click();
      return;
    }
    await page.getByRole('option', { name: option, exact: true }).click();
    return;
  }
  await page.getByRole('option', { name: option.label, exact: true }).click();
}
