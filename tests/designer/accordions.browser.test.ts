import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'greeting',
      type: 'text',
      content: ['Hello'],
    },
  ],
};

const DATA = { patient: { name: 'Amelia', age: 46 }, visit: { department: 'Cardiology' } };

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

function open(themes?: readonly string[]): Promise<Page> {
  return openDesigner(browser, {
    template: TEMPLATE,
    data: DATA,
    collapsedAccordions: true,
    ...(themes === undefined ? {} : { themes }),
  });
}

function heads(page: Page, scope: string): Promise<{ label: string; open: boolean }[]> {
  return page.evaluate((selector) => {
    const root = document.querySelector(selector);
    return [...(root?.querySelectorAll('.dsd-group-head') ?? [])].map((head) => ({
      label: head.textContent.trim(),
      open: head.getAttribute('aria-expanded') === 'true',
    }));
  }, scope);
}

describe('accordion behavior', () => {
  it('opens the toolbox and closes layers by default, and remembers what the user opened', async () => {
    const page = await open();
    try {
      const layers = page.locator('.dsd-layers > .dsd-group > .dsd-group-head');
      const toolbox = page.locator('.dsd-toolbox > .dsd-group > .dsd-group-head');
      await expect(toolbox.getAttribute('aria-expanded')).resolves.toBe('true');
      await expect(layers.getAttribute('aria-expanded')).resolves.toBe('false');
      await expect(page.locator('[data-layer="greeting"]').isVisible()).resolves.toBe(false);
      await layers.click();
      await expect(page.locator('[data-layer="greeting"]').isVisible()).resolves.toBe(true);
      await page.locator('[data-layer="greeting"]').click();
      await page.evaluate(() => {
        globalThis.__editor?.select([]);
      });
      await expect(layers.getAttribute('aria-expanded')).resolves.toBe('true');
      await toolbox.click();
      await expect(toolbox.getAttribute('aria-expanded')).resolves.toBe('false');
      await expect(layers.getAttribute('aria-expanded')).resolves.toBe('true');
    } finally {
      await page.close();
    }
  });

  it('keeps header, body and footer as accordions that still choose the insert target', async () => {
    const page = await open();
    try {
      await page.locator('.dsd-layers > .dsd-group > .dsd-group-head').click();
      const regions = await heads(page, '.dsd-layers');
      expect(regions).toEqual([
        { label: 'Layers', open: true },
        { label: 'Header', open: false },
        { label: 'Body', open: true },
        { label: 'Footer', open: false },
      ]);
      const header = page.getByRole('button', { name: 'Header', exact: true });
      await header.click();
      await expect(header.getAttribute('aria-expanded')).resolves.toBe('true');
      await expect(header.getAttribute('aria-pressed')).resolves.toBe('true');
      await header.click();
      await expect(header.getAttribute('aria-expanded')).resolves.toBe('false');
      await expect(header.getAttribute('aria-pressed')).resolves.toBe('false');
    } finally {
      await page.close();
    }
  });

  it('opens only the first inspector section and allows several open at once', async () => {
    const page = await open();
    try {
      const sections = await heads(page, '.dsd-insp');
      expect(sections.length).toBeGreaterThan(2);
      expect(sections.map((section) => section.open)).toEqual(
        sections.map((_, index) => index === 0),
      );
      await page.getByRole('button', { name: 'Language and data', exact: true }).click();
      await page.getByRole('button', { name: 'Document', exact: true }).click();
      const after = await heads(page, '.dsd-insp');
      expect(after.filter((section) => section.open).map((section) => section.label)).toEqual([
        'Page',
        'Language and data',
        'Document',
      ]);
      await page.evaluate(() => {
        globalThis.__editor?.select(['greeting']);
      });
      const element = await heads(page, '.dsd-insp');
      expect(element[0]?.open).toBe(true);
      expect(element.slice(1).every((section) => !section.open)).toBe(true);
    } finally {
      await page.close();
    }
  });

  it('opens only the first group of the Data tab', async () => {
    const page = await open();
    try {
      await page.getByRole('tab', { name: 'Data' }).click();
      const groups = await heads(page, '[aria-label="Data"].dsd-panel');
      expect(groups.map((group) => group.open)).toEqual([true, false, false]);
      await page.getByRole('button', { name: 'Binding paths', exact: true }).click();
      await expect(page.getByTestId('schema-source').isVisible()).resolves.toBe(true);
      await expect(page.locator('textarea[aria-label="Sample data"]').isVisible()).resolves.toBe(
        true,
      );
    } finally {
      await page.close();
    }
  });

  it('offers themes as a dropdown and never a free text input', async () => {
    const page = await open(['clinic', 'night']);
    try {
      await page.getByRole('button', { name: 'Language and data', exact: true }).click();
      const theme = page.getByRole('combobox', { name: 'Theme', exact: true });
      await theme.click();
      await expect(page.getByRole('option').allTextContents()).resolves.toEqual(
        expect.arrayContaining(['clinic', 'night']),
      );
      await page.getByRole('option', { name: 'night', exact: true }).click();
      const config = await page.evaluate(() =>
        JSON.stringify(globalThis.__editor?.getState().document ?? null),
      );
      expect(config).toContain('"theme":"night"');
    } finally {
      await page.close();
    }
  });

  it('binds a text element to a data field from the canvas label', async () => {
    const page = await open();
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['greeting']);
      });
      const chip = page.locator('.dsd-move-handle');
      await chip.waitFor();
      await chip.click();
      const popover = page.getByRole('dialog', { name: 'Bind to a data field' });
      await popover.waitFor();
      await popover.getByRole('button', { name: /patient\.name/ }).click();
      await expect(popover.count()).resolves.toBe(0);
      const content = await page.evaluate(() =>
        JSON.stringify(globalThis.__editor?.getState().index.entries.get('greeting')?.node ?? {}),
      );
      expect(content).toContain('"content":[{"path":"patient.name"}]');
    } finally {
      await page.close();
    }
  });

  it('fills the height of the JSON and Problems tabs and keeps scrollbars thin', async () => {
    const page = await open();
    try {
      await page.getByRole('tab', { name: 'JSON' }).click();
      const sizes = await page.evaluate(() => {
        const area = document.querySelector('textarea[aria-label="JSON"]')?.getBoundingClientRect();
        const side = document.querySelector('.dsd-right')?.getBoundingClientRect();
        return { area: area?.height ?? 0, side: side?.height ?? 0 };
      });
      expect(sizes.area).toBeGreaterThan(sizes.side * 0.6);
      await page.getByRole('tab', { name: 'Problems' }).click();
      const panel = await page.evaluate(() => {
        const element = document
          .querySelector('[aria-label="Problems"].dsd-panel')
          ?.getBoundingClientRect();
        const side = document.querySelector('.dsd-right')?.getBoundingClientRect();
        return { panel: element?.height ?? 0, side: side?.height ?? 0 };
      });
      expect(panel.panel).toBeGreaterThan(panel.side * 0.6);
      const thickness = await page.evaluate(() => {
        const side = document.querySelector<HTMLElement>('.dsd-side');
        return side === null ? 0 : side.offsetWidth - side.clientWidth;
      });
      expect(thickness).toBeLessThanOrEqual(5);
    } finally {
      await page.close();
    }
  });

  it('labels the page number tool Pg number so it fits its button', async () => {
    const page = await open();
    try {
      const tool = page.locator('[data-tool="pageNumber"]');
      await expect(tool.textContent()).resolves.toBe('Pg number');
      const fits = await tool.evaluate((button) => button.scrollWidth <= button.clientWidth);
      expect(fits).toBe(true);
    } finally {
      await page.close();
    }
  });
});
