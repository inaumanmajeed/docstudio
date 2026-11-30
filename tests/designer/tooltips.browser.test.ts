import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [{ id: 'greeting', type: 'text', content: ['Hello'] }],
};

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

describe('custom tooltips', () => {
  it('shows a themed tooltip on hover and removes the native one', async () => {
    const page = await openDesigner(browser, { template: TEMPLATE, data: {} });
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['greeting']);
      });
      const wrap = page.getByRole('button', { name: 'Wrap in stack', exact: true });
      await wrap.hover();
      const tip = page.getByRole('tooltip');
      await tip.waitFor();
      await expect(tip.textContent()).resolves.toBe('Wrap in stack');
      await expect(wrap.getAttribute('title')).resolves.toBeNull();
      const box = await tip.boundingBox();
      const target = await wrap.boundingBox();
      if (box === null || target === null) throw new Error('missing boxes');
      expect(box.y).toBeGreaterThanOrEqual(target.y + target.height);
      await page.mouse.move(700, 600);
      await expect(page.getByRole('tooltip').count()).resolves.toBe(0);
      await expect(wrap.getAttribute('title')).resolves.toBe('Wrap in stack');
    } finally {
      await page.close();
    }
  });

  it('hides when the pointer is pressed and shows on keyboard focus', async () => {
    const page = await openDesigner(browser, { template: TEMPLATE, data: {} });
    try {
      const undo = page.getByRole('button', { name: 'Undo', exact: true });
      await undo.hover();
      await page.getByRole('tooltip').waitFor();
      await page.mouse.down();
      await expect(page.getByRole('tooltip').count()).resolves.toBe(0);
      await page.mouse.up();
      await page.mouse.move(700, 600);
      await page.keyboard.press('Tab');
      await page.getByRole('tooltip').waitFor();
      await expect(page.getByRole('tooltip').textContent()).resolves.not.toBe('');
    } finally {
      await page.close();
    }
  });

  it('stays centered on the hovered control even at the right edge of the window', async () => {
    const page = await openDesigner(browser, { template: TEMPLATE, data: {} });
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['greeting']);
      });
      const remove = page.getByRole('button', { name: 'Delete', exact: true });
      await remove.hover();
      const tip = page.getByRole('tooltip');
      await tip.waitFor();
      const box = await tip.boundingBox();
      const target = await remove.boundingBox();
      if (box === null || target === null) throw new Error('missing boxes');
      expect(box.width).toBeGreaterThan(40);
      expect(box.height).toBeLessThan(40);
      expect(box.x).toBeLessThan(target.x + target.width);
      expect(box.x + box.width).toBeGreaterThan(target.x);
      expect(box.x + box.width).toBeLessThanOrEqual(1600);
    } finally {
      await page.close();
    }
  });

  it('shows no tooltip on the document canvas', async () => {
    const page = await openDesigner(browser, { template: TEMPLATE, data: {} });
    try {
      await expect(page.locator('iframe').first().getAttribute('title')).resolves.toBeNull();
      const frame = await page.locator('iframe').first().boundingBox();
      if (frame === null) throw new Error('no canvas');
      await page.mouse.move(frame.x + 200, frame.y + 120);
      await page.waitForTimeout(700);
      await expect(page.getByRole('tooltip').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });
});
