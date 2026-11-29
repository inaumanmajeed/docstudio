import type { Browser, Locator, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { JsonValue } from '../../src/core/index.js';
import { launch, openDesigner, waitForFrameText } from './support.js';

const SAMPLE: JsonValue = {
  customer: { name: 'Ada' },
  orders: [
    { id: 1, name: 'A' },
    { id: 2, name: 'B' },
    { id: 3, name: 'C' },
  ],
};

const EMPTY_TEMPLATE = { schemaVersion: '1.0.0', body: [] };

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

async function open(): Promise<Page> {
  return openDesigner(browser, { template: EMPTY_TEMPLATE, data: SAMPLE });
}

async function documentOf(page: Page): Promise<string> {
  return page.evaluate(() => JSON.stringify(globalThis.__editor?.getState().document ?? null));
}

async function nodeOf(page: Page, id: string): Promise<Record<string, unknown>> {
  const text = await page.evaluate(
    (target) => JSON.stringify(globalThis.__editor?.getState().index.entries.get(target)?.node),
    id,
  );
  const parsed: unknown = JSON.parse(text);
  if (typeof parsed !== 'object' || parsed === null) throw new Error(`no node ${id}`);
  return Object.fromEntries(Object.entries(parsed));
}

async function containerOf(page: Page, id: string): Promise<string> {
  return page.evaluate(
    (target) =>
      JSON.stringify(globalThis.__editor?.getState().index.entries.get(target)?.container),
    id,
  );
}

async function frameTexts(page: Page, selector: string): Promise<string[]> {
  return page.evaluate(
    (css) =>
      [...(document.querySelector('iframe')?.contentDocument?.querySelectorAll(css) ?? [])].map(
        (el) => el.textContent,
      ),
    selector,
  );
}

async function center(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error('no box');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function createBoundRepeater(page: Page): Promise<void> {
  await page.locator('[data-tool="repeater"]').click();
  const source = page.getByRole('combobox', { name: 'source: Data path' });
  await source.fill('orders');
  await source.press('Enter');
}

describe('repeater designer', () => {
  it('creates a repeater, binds its source and gives it an alias', async () => {
    const page = await open();
    try {
      await page.locator('[data-tool="repeater"]').click();
      expect((await nodeOf(page, 'repeater-1'))['source']).toEqual({ path: 'items' });
      const source = page.getByRole('combobox', { name: 'source: Data path' });
      await source.fill('orders');
      await source.press('Enter');
      expect((await nodeOf(page, 'repeater-1'))['source']).toEqual({ path: 'orders' });
      await expect(page.getByTestId('repeater-rows').textContent()).resolves.toContain('3 rows');
      await expect(page.getByTestId('expr-preview-text').first().textContent()).resolves.toBe(
        '3 rows',
      );
      await page.getByLabel('Item name', { exact: true }).fill('order');
      expect((await nodeOf(page, 'repeater-1'))['as']).toBe('order');
    } finally {
      await page.close();
    }
  });

  it('adds children into the repeater and shows one rendered block per row', async () => {
    const page = await open();
    try {
      await createBoundRepeater(page);
      await page.locator('[data-tool="text"]').click();
      expect(await containerOf(page, 'text-1')).toBe(
        '{"kind":"node","id":"repeater-1","list":"children"}',
      );
      await page.waitForFunction(
        () =>
          (document
            .querySelector('iframe')
            ?.contentDocument?.querySelectorAll('[data-ds-id^="text-1"]').length ?? 0) === 3,
      );
      expect(await frameTexts(page, '[data-ds-id^="text-1"]')).toEqual(['Text', 'Text', 'Text']);
    } finally {
      await page.close();
    }
  });

  it('suggests item paths inside the children and previews the first row', async () => {
    const page = await open();
    try {
      await createBoundRepeater(page);
      await page.locator('[data-tool="text"]').click();
      await page.getByRole('button', { name: 'Add binding' }).click();
      await page.getByRole('button', { name: /^Segment 2:/ }).click();
      const combo = page.getByRole('combobox', { name: 'Segment 2: Data path' });
      await combo.fill('');
      await combo.focus();
      await page.keyboard.press('ArrowDown');
      const offered = await page.locator('[role="option"] code').allTextContents();
      expect(offered).toContain('name');
      expect(offered).toContain('$index');
      expect(offered).toContain('$root.customer.name');
      await combo.fill('name');
      await combo.press('Enter');
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toBe('A');
      await page.getByRole('button', { name: 'Remove 1' }).click();
      await page.waitForFunction(
        () =>
          [
            ...(document
              .querySelector('iframe')
              ?.contentDocument?.querySelectorAll('[data-ds-id^="text-1"]') ?? []),
          ]
            .map((el) => el.textContent)
            .join(',') === 'A,B,C',
      );
      const index = page.getByRole('combobox', { name: 'Segment 1: Data path' });
      await page.getByRole('button', { name: /^Segment 1:/ }).click();
      await index.fill('$index');
      await index.press('Enter');
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toBe('0');
    } finally {
      await page.close();
    }
  });

  it('shows the empty region as its own layer and renders it when there are no rows', async () => {
    const page = await open();
    try {
      await createBoundRepeater(page);
      await page.locator('[data-tool="text"]').click();
      await page.evaluate(() => {
        globalThis.__editor?.select(['repeater-1']);
      });
      await page.getByRole('button', { name: 'Add text to the empty state' }).click();
      expect(await containerOf(page, 'text-2')).toBe(
        '{"kind":"node","id":"repeater-1","list":"empty"}',
      );
      await expect(
        page.locator('[data-layer="repeater-1::empty"]').textContent(),
      ).resolves.toContain('Empty state');
      await expect(
        page.locator('[data-layer="repeater-1::empty"] + ul [data-layer="text-2"]').count(),
      ).resolves.toBe(1);
      await page.evaluate(() => {
        globalThis.__editor?.select(['text-2']);
      });
      await page.getByRole('button', { name: /^Segment 1:/ }).click();
      await page.getByRole('textbox', { name: 'Segment 1: Text', exact: true }).fill('No orders');
      await page.getByRole('tab', { name: 'Data' }).click();
      await page
        .locator('textarea[aria-label="Sample data"]')
        .fill(JSON.stringify({ customer: { name: 'Ada' }, orders: [] }));
      await page.getByRole('button', { name: 'Apply' }).click();
      await waitForFrameText(page, 'No orders');
      expect(await frameTexts(page, '[data-ds-id^="text-1"]')).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('keeps the enclosing scope for paths inside the empty region', async () => {
    const page = await open();
    try {
      await createBoundRepeater(page);
      await page.evaluate(() => {
        globalThis.__editor?.select(['repeater-1']);
      });
      await page.getByRole('button', { name: 'Add text to the empty state' }).click();
      await page.getByRole('button', { name: 'Add binding' }).click();
      await page.getByRole('button', { name: /^Segment 2:/ }).click();
      const combo = page.getByRole('combobox', { name: 'Segment 2: Data path' });
      await combo.fill('');
      await combo.focus();
      await page.keyboard.press('ArrowDown');
      const offered = await page.locator('[role="option"] code').allTextContents();
      expect(offered).toContain('customer.name');
      expect(offered).not.toContain('$index');
      expect(offered).not.toContain('name');
    } finally {
      await page.close();
    }
  });

  it('drops a toolbox item into the empty region as one undo step', async () => {
    const page = await open();
    try {
      await createBoundRepeater(page);
      const before = await documentOf(page);
      const row = page.locator('[data-layer="repeater-1::empty"]');
      const tool = page.locator('[data-tool="divider"]');
      const from = await center(tool);
      const to = await center(row);
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 12 });
      await page.mouse.up();
      expect(await containerOf(page, 'divider-1')).toBe(
        '{"kind":"node","id":"repeater-1","list":"empty"}',
      );
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('refuses to drop a repeater into its own empty region with an announcement', async () => {
    const page = await open();
    try {
      await createBoundRepeater(page);
      const before = await documentOf(page);
      const own = page.locator('[data-layer="repeater-1"]');
      const box = await own.boundingBox();
      const target = await center(page.locator('[data-layer="repeater-1::empty"]'));
      if (box === null) throw new Error('no row');
      await page.mouse.move(box.x + 20, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(target.x, target.y, { steps: 12 });
      await page.mouse.up();
      await expect(page.locator('.dsd-live').textContent()).resolves.toContain('Change refused');
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });
});
