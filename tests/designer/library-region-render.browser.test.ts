import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

const BADGE = {
  schemaVersion: '1.0.0',
  body: [{ id: 'b', type: 'text', content: ['BADGE-TEXT'] }],
};
const LIBRARY = [
  {
    name: 'badge',
    version: '1.0.0',
    template: BADGE,
    hash: 'hb',
    notes: '',
    publishedAt: '2026-11-30T10:00:00Z',
  },
];
const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [{ id: 'intro', type: 'text', content: ['INTRO-TEXT'] }],
};
const PRINT_STUB =
  'window.__prints = []; window.print = function () { if (window === window.top) return; window.top.__prints.push(document.documentElement.outerHTML); window.dispatchEvent(new Event("afterprint")); };';

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

interface Rendered {
  readonly canvas: string;
  readonly view: string;
  readonly printed: string;
  readonly problems: string;
}

async function insertAndRender(
  region: 'Header' | 'Body' | 'Footer' | undefined,
  selectFirst = false,
): Promise<{ page: Page; rendered: Rendered }> {
  const page = await openDesigner(browser, {
    template: TEMPLATE,
    data: {},
    library: LIBRARY,
    collapsedAccordions: true,
    actions: {},
    initScript: PRINT_STUB,
  });
  await page.locator('.dsd-layers > .dsd-group > .dsd-group-head').click();
  if (region !== undefined) await page.getByRole('button', { name: region, exact: true }).click();
  if (selectFirst) await page.locator('[data-layer="intro"]').click();
  await page.getByRole('tab', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Insert badge', exact: true }).click();
  await page.waitForFunction(
    () =>
      document
        .querySelector('iframe')
        ?.contentDocument?.querySelector('body')
        ?.innerHTML.includes('BADGE-TEXT') === true,
  );
  const canvas = await page.evaluate(
    () => document.querySelector('iframe')?.contentDocument?.querySelector('body')?.innerHTML ?? '',
  );
  await page.getByRole('button', { name: 'View', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  const view = await dialog.frameLocator('iframe').locator('html').innerHTML();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Print', exact: true }).click();
  await page.waitForFunction(() => (globalThis.__prints ?? []).length === 1);
  const printed = await page.evaluate(() => globalThis.__prints?.[0] ?? '');
  const problems = (await page.getByRole('tab', { name: /^Problems/ }).textContent()) ?? '';
  return { page, rendered: { canvas, view, printed, problems } };
}

function before(html: string, first: string, second: string): boolean {
  const a = html.indexOf(first);
  const b = html.indexOf(second);
  return a >= 0 && b >= 0 && a < b;
}

describe('a library component renders in every region', () => {
  it('renders in the header on the canvas, in View and in Print, before the body', async () => {
    const { page, rendered } = await insertAndRender('Header');
    try {
      for (const html of [rendered.canvas, rendered.view, rendered.printed]) {
        expect(html).toContain('BADGE-TEXT');
        expect(before(html, 'BADGE-TEXT', 'INTRO-TEXT')).toBe(true);
      }
      expect(rendered.problems).toBe('Problems');
    } finally {
      await page.close();
    }
  });

  it('renders in the body after the existing content', async () => {
    const { page, rendered } = await insertAndRender(undefined);
    try {
      for (const html of [rendered.canvas, rendered.view, rendered.printed]) {
        expect(before(html, 'INTRO-TEXT', 'BADGE-TEXT')).toBe(true);
      }
      expect(rendered.problems).toBe('Problems');
    } finally {
      await page.close();
    }
  });

  it('renders in the footer after the body', async () => {
    const { page, rendered } = await insertAndRender('Footer');
    try {
      for (const html of [rendered.canvas, rendered.view, rendered.printed]) {
        expect(before(html, 'INTRO-TEXT', 'BADGE-TEXT')).toBe(true);
      }
      const text = await page.evaluate(() =>
        JSON.stringify(globalThis.__editor?.getState().document),
      );
      expect(text).toContain('"footer":{"height":20,"children":[{"id":"badge-1"');
      expect(rendered.problems).toBe('Problems');
    } finally {
      await page.close();
    }
  });

  it('lets a selected element win over the chosen region', async () => {
    const { page, rendered } = await insertAndRender('Footer', true);
    try {
      const text = await page.evaluate(() =>
        JSON.stringify(globalThis.__editor?.getState().document),
      );
      expect(text).not.toContain('"footer"');
      expect(text).toContain('"body":[{"id":"intro"');
      expect(before(rendered.printed, 'INTRO-TEXT', 'BADGE-TEXT')).toBe(true);
    } finally {
      await page.close();
    }
  });
});
