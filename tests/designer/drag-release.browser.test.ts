import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

describe('lost pointer release', () => {
  it('ends a drag when the pointer moves again with no button pressed', async () => {
    const page = await openDesigner(browser, {
      template: { schemaVersion: '1.0.0', body: [] },
      data: {},
    });
    try {
      await page.evaluate(() => {
        window.addEventListener(
          'pointerup',
          (event) => {
            event.stopImmediatePropagation();
          },
          true,
        );
      });
      const tool = await page.locator('[data-tool="text"]').boundingBox();
      if (tool === null) throw new Error('no tool');
      await page.mouse.move(tool.x + 20, tool.y + 10);
      await page.mouse.down();
      await page.mouse.move(tool.x + 120, tool.y + 90, { steps: 6 });
      await expect(page.getByTestId('drag-ghost').count()).resolves.toBe(1);
      await page.mouse.up();
      await page.mouse.move(tool.x + 160, tool.y + 120, { steps: 4 });
      await expect(page.getByTestId('drag-ghost').count()).resolves.toBe(0);
      await expect(page.locator('[data-layer]').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });
});
