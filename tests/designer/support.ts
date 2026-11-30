import { build } from 'esbuild';
import { chromium, firefox, webkit, type Browser, type Page } from 'playwright';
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
  const name = process.env['DOCSTUDIO_BROWSER'];
  if (name === 'firefox') return firefox.launch();
  if (name === 'webkit') return webkit.launch();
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
  readonly collapsedAccordions?: boolean;
  readonly themes?: readonly string[];
  readonly actions?: unknown;
  readonly initScript?: string;
  readonly handlers?: { submit?: 'ok' | 'fail' | 'slow'; view?: boolean; print?: boolean };
}

export async function openDesigner(browser: Browser, options: OpenOptions): Promise<Page> {
  const context = await browser.newContext({
    viewport: options.viewport ?? { width: 1600, height: 1000 },
    ...(options.touch === true ? { hasTouch: true } : {}),
  });
  if (options.initScript !== undefined) await context.addInitScript(options.initScript);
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
    ...(options.themes === undefined ? {} : { themes: options.themes }),
    ...(options.actions === undefined ? {} : { actions: options.actions }),
    ...(options.handlers === undefined ? {} : { handlers: options.handlers }),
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
  if (options.collapsedAccordions !== true) {
    await page.addStyleTag({
      content: '.dsd-root .dsd-group-body[hidden]{display:block!important}',
    });
  }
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

export function contrastFailures(page: Page, rootSelector: string): Promise<string[]> {
  return page.evaluate((selector) => {
    const parse = (value: string): [number, number, number, number] => {
      const match = /rgba?\(([^)]+)\)/.exec(value);
      if (match === null || match[1] === undefined) return [0, 0, 0, 0];
      const parts = match[1].split(',').map((part) => Number.parseFloat(part));
      return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
    };
    const luminance = (color: [number, number, number, number]): number => {
      const channel = (value: number): number => {
        const scaled = value / 255;
        return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(color[0]) + 0.7152 * channel(color[1]) + 0.0722 * channel(color[2]);
    };
    const backgroundOf = (element: Element): [number, number, number, number] => {
      let node: Element | null = element;
      while (node !== null) {
        const color = parse(getComputedStyle(node).backgroundColor);
        if (color[3] > 0.99) return color;
        node = node.parentElement;
      }
      return [255, 255, 255, 1];
    };
    const bad: string[] = [];
    for (const root of document.querySelectorAll(selector)) {
      for (const element of root.querySelectorAll('*')) {
        if (element.closest('iframe') !== null) continue;
        const own = [...element.childNodes].some(
          (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '',
        );
        if (!own) continue;
        const style = getComputedStyle(element);
        if (style.visibility === 'hidden' || style.display === 'none') continue;
        if (element.closest('[disabled], [aria-disabled="true"]') !== null) continue;
        const a = luminance(parse(style.color)) + 0.05;
        const b = luminance(backgroundOf(element)) + 0.05;
        const ratio = Math.max(a, b) / Math.min(a, b);
        const size = Number.parseFloat(style.fontSize);
        const bold = Number.parseInt(style.fontWeight, 10) >= 700;
        const needed = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
        if (ratio < needed) {
          bad.push(
            `${element.getAttribute('class') ?? element.tagName}: ${ratio.toFixed(2)} ${style.color} on ${getComputedStyle(element.parentElement ?? element).backgroundColor} "${element.textContent.slice(0, 24)}"`,
          );
        }
      }
    }
    return bad;
  }, rootSelector);
}
