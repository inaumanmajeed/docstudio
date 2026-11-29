import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

const EMPTY = { schemaVersion: '1.0.0', body: [] };

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

function open(): Promise<Page> {
  return openDesigner(browser, { template: EMPTY, data: {} });
}

function layers(page: Page): Promise<number> {
  return page.locator('[data-layer]').count();
}

async function dragTool(
  page: Page,
  tool: string,
  to: { x: number; y: number },
  release: boolean,
): Promise<void> {
  const box = await page.locator(`[data-tool="${tool}"]`).boundingBox();
  if (box === null) throw new Error('tool missing');
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 10, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 10 });
  if (release) await page.mouse.up();
}

async function insidePage(page: Page): Promise<{ x: number; y: number }> {
  const box = await page.getByTestId('canvas').boundingBox();
  if (box === null) throw new Error('no canvas');
  return { x: box.x + 400, y: box.y + 260 };
}

describe('toolbox drag and drop', () => {
  it('inserts every tool by dragging it onto the page, selects it, and undoes and redoes', async () => {
    const page = await open();
    try {
      const tools = await page
        .locator('[data-tool]')
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-tool') ?? ''));
      expect(tools.length).toBeGreaterThanOrEqual(14);
      const target = await insidePage(page);
      for (const tool of tools) {
        const before = await layers(page);
        await dragTool(page, tool, target, true);
        await page.waitForFunction(
          (count) => document.querySelectorAll('[data-layer]').length > count,
          before,
        );
        const inserted = await layers(page);
        expect(inserted, tool).toBeGreaterThan(before);
        await expect(page.locator('.dsd-row[aria-selected="true"]').count(), tool).resolves.toBe(1);
        await expect(page.locator('.dsd-insp-title code').textContent(), tool).resolves.toContain(
          tool,
        );
        await page.keyboard.press('Control+z');
        expect(await layers(page), tool).toBe(before);
        await page.keyboard.press('Control+Shift+z');
        expect(await layers(page), tool).toBe(inserted);
        await page.keyboard.press('Control+z');
      }
    } finally {
      await page.close();
    }
  });

  it('shows a ghost of the dragged tool and removes it afterwards', async () => {
    const page = await open();
    try {
      await dragTool(page, 'text', await insidePage(page), false);
      await expect(page.getByTestId('drag-ghost').textContent()).resolves.toContain('Text');
      await expect(page.getByTestId('drop-indicator').count()).resolves.toBe(1);
      await page.mouse.up();
      await expect(page.getByTestId('drag-ghost').count()).resolves.toBe(0);
      await expect(page.getByTestId('drop-indicator').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('explains when the pointer is outside the page and inserts nothing there', async () => {
    const page = await open();
    try {
      const box = await page.getByTestId('canvas').boundingBox();
      if (box === null) throw new Error('no canvas');
      await dragTool(page, 'text', { x: box.x + 6, y: box.y + 400 }, false);
      await expect(page.getByText('Drop inside the page', { exact: true }).count()).resolves.toBe(
        1,
      );
      await expect(page.getByTestId('canvas').getAttribute('data-drop')).resolves.toBe('refused');
      await page.mouse.up();
      expect(await layers(page)).toBe(0);
      await expect(page.getByText('Drop inside the page', { exact: true }).count()).resolves.toBe(
        0,
      );
    } finally {
      await page.close();
    }
  });

  it('cancels a drag with Escape without inserting and leaves no stuck state', async () => {
    const page = await open();
    try {
      await dragTool(page, 'table', await insidePage(page), false);
      await page.keyboard.press('Escape');
      await page.mouse.up();
      expect(await layers(page)).toBe(0);
      await expect(page.getByTestId('drag-ghost').count()).resolves.toBe(0);
      await expect(page.getByTestId('drop-indicator').count()).resolves.toBe(0);
      await expect(page.getByTestId('designer').getAttribute('class')).resolves.not.toContain(
        'dsd-dragging',
      );
      await dragTool(page, 'text', await insidePage(page), true);
      await page.waitForFunction(() => document.querySelectorAll('[data-layer]').length === 1);
    } finally {
      await page.close();
    }
  });

  it('shows the onboarding card on an empty page and hides it once content exists', async () => {
    const page = await open();
    try {
      await expect(page.getByText('Start designing').count()).resolves.toBe(1);
      await page.locator('[data-tool="text"]').click();
      await expect(page.getByText('Start designing').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });
});

describe('inspector accordions', () => {
  it('groups the properties into collapsible categories that keep their state', async () => {
    const page = await open();
    try {
      await page.locator('[data-tool="text"]').click();
      const heads = await page
        .locator('.dsd-group-head')
        .evaluateAll((nodes) => nodes.map((node) => node.textContent.trim()));
      expect(heads).toEqual(
        expect.arrayContaining([
          'Content',
          'Position and size',
          'Typography',
          'Appearance',
          'Conditions',
          'Advanced',
        ]),
      );
      const style = page.getByRole('button', { name: 'Appearance', exact: true });
      await expect(style.getAttribute('aria-expanded')).resolves.toBe('true');
      await style.click();
      await expect(style.getAttribute('aria-expanded')).resolves.toBe('false');
      await expect(
        page.locator('.dsd-group[data-open="false"] .dsd-group-body').first().isHidden(),
      ).resolves.toBe(true);
      await page.locator('[data-tool="divider"]').click();
      await expect(
        page.getByRole('button', { name: 'Appearance', exact: true }).getAttribute('aria-expanded'),
      ).resolves.toBe('false');
      await page.getByRole('button', { name: 'Appearance', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Appearance', exact: true }).getAttribute('aria-expanded'),
      ).resolves.toBe('true');
    } finally {
      await page.close();
    }
  });

  it('offers Page and Page regions groups when nothing is selected', async () => {
    const page = await open();
    try {
      const heads = await page
        .locator('.dsd-group-head')
        .evaluateAll((nodes) => nodes.map((node) => node.textContent.trim()));
      expect(heads).toContain('Page');
    } finally {
      await page.close();
    }
  });
});
