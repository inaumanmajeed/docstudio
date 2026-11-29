import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';
import { loadData, loadTemplate } from '../../src/designer/golden.fixture.js';

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

function open(name: 'certificate' | 'invoice' = 'certificate', height = 1000): Promise<Page> {
  return openDesigner(browser, {
    template: loadTemplate(name),
    data: loadData(name),
    viewport: { width: 1600, height },
  });
}

function regions(page: Page): Promise<{ header: string[]; footer: string[]; body: string[] }> {
  return page.evaluate(() => {
    const doc = globalThis.__editor?.getState().document;
    const ids = (value: unknown): string[] =>
      Array.isArray(value)
        ? value.flatMap((node: unknown) =>
            typeof node === 'object' && node !== null && typeof Reflect.get(node, 'id') === 'string'
              ? [String(Reflect.get(node, 'id'))]
              : [],
          )
        : [];
    const page: unknown =
      typeof doc === 'object' && doc !== null ? Reflect.get(doc, 'page') : undefined;
    const part = (key: string): unknown =>
      typeof page === 'object' && page !== null && typeof Reflect.get(page, key) === 'object'
        ? Reflect.get(Reflect.get(page, key), 'children')
        : undefined;
    return {
      header: ids(part('header')),
      footer: ids(part('footer')),
      body: ids(typeof doc === 'object' && doc !== null ? Reflect.get(doc, 'body') : undefined),
    };
  });
}

describe('header and footer authoring', () => {
  it('creates a header by choosing it in Layers and inserting from the toolbox', async () => {
    const page = await open();
    try {
      expect((await regions(page)).header).toEqual([]);
      await page.getByRole('button', { name: 'Header', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Header', exact: true }).getAttribute('aria-pressed'),
      ).resolves.toBe('true');
      await page.locator('[data-tool="text"]').click();
      await page.waitForFunction(
        () => (globalThis.__editor?.getState().index.entries.size ?? 0) > 6,
      );
      const after = await regions(page);
      expect(after.header).toEqual(['text-1']);
      await expect(page.locator('[data-layer="text-1"]').count()).resolves.toBe(1);
    } finally {
      await page.close();
    }
  });

  it('creates a footer by dragging a tool onto the Footer label', async () => {
    const page = await open();
    try {
      const target = await page.getByRole('button', { name: 'Footer', exact: true }).boundingBox();
      const tool = await page.locator('[data-tool="pageNumber"]').boundingBox();
      if (target === null || tool === null) throw new Error('missing');
      await page.mouse.move(tool.x + 20, tool.y + 15);
      await page.mouse.down();
      await page.mouse.move(tool.x + 40, tool.y + 40, { steps: 4 });
      await page.mouse.move(target.x + 10, target.y + 8, { steps: 10 });
      await page.mouse.up();
      await page.waitForFunction(
        () => (globalThis.__editor?.getState().index.entries.size ?? 0) > 6,
      );
      expect((await regions(page)).footer).toEqual(['pageNumber-1']);
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect((await regions(page)).footer).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('inserts into the body again once an element is selected', async () => {
    const page = await open();
    try {
      await page.getByRole('button', { name: 'Header', exact: true }).click();
      await page.locator('[data-layer="sheet"]').click();
      await expect(
        page.getByRole('button', { name: 'Header', exact: true }).getAttribute('aria-pressed'),
      ).resolves.toBe('false');
      await page.locator('[data-tool="text"]').click();
      await page.waitForFunction(
        () => (globalThis.__editor?.getState().index.entries.size ?? 0) > 6,
      );
      const after = await regions(page);
      expect(after.header).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('adds to an existing footer instead of replacing it', async () => {
    const page = await open('invoice');
    try {
      expect((await regions(page)).footer).toEqual(['pg']);
      await page.getByRole('button', { name: 'Footer', exact: true }).click();
      await page.locator('[data-tool="text"]').click();
      await page.waitForFunction(
        () => (globalThis.__editor?.getState().index.entries.size ?? 0) > 10,
      );
      const footer = (await regions(page)).footer;
      expect(footer).toHaveLength(2);
      expect(footer).toContain('pg');
    } finally {
      await page.close();
    }
  });
});

describe('print and pdf previews', () => {
  it('explains that header and footer print in the margins', async () => {
    const page = await open('invoice');
    try {
      await expect(page.getByTestId('margin-note').count()).resolves.toBe(0);
      for (const label of ['Print', 'PDF']) {
        await page.getByRole('radio', { name: label, exact: true }).click();
        await expect(page.getByTestId('margin-note').count(), label).resolves.toBe(1);
      }
      await page.getByRole('radio', { name: 'Screen', exact: true }).click();
      await expect(page.getByTestId('margin-note').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('stays quiet when the page has no header or footer', async () => {
    const page = await open('certificate');
    try {
      await page.getByRole('radio', { name: 'PDF', exact: true }).click();
      await expect(page.getByTestId('margin-note').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });
});

describe('the document never scrolls', () => {
  it('keeps the application inside the window after inserting every tool', async () => {
    const page = await open('certificate', 680);
    try {
      const tools = await page
        .locator('[data-tool]')
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-tool') ?? ''));
      for (const tool of tools) {
        await page.locator(`[data-tool="${tool}"]`).click();
        await page.waitForTimeout(150);
        const sizes = await page.evaluate(() => ({
          scroll: document.documentElement.scrollHeight,
          view: window.innerHeight,
        }));
        expect(sizes.scroll, tool).toBeLessThanOrEqual(sizes.view);
      }
    } finally {
      await page.close();
    }
  });
});
