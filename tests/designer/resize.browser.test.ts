import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openGolden } from './support.js';

const PX_PER_MM = 96 / 25.4;

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

function symbolSize(page: Page, id: string): Promise<{ w: number; h: number; svgH: number }> {
  return page.evaluate((target) => {
    const frame = document.querySelector('.dsd-stage iframe');
    const doc = frame instanceof HTMLIFrameElement ? frame.contentDocument : null;
    const element = doc?.querySelector(`[data-ds-id="${target}"]`);
    const svg = element?.querySelector('svg');
    if (element === null || element === undefined || svg === null || svg === undefined) {
      throw new Error('symbol missing');
    }
    return {
      w: element.getBoundingClientRect().width,
      h: element.getBoundingClientRect().height,
      svgH: svg.getBoundingClientRect().height,
    };
  }, id);
}

async function resizeFromSouthEast(page: Page, id: string, dx: number, dy: number): Promise<void> {
  await page.evaluate((target) => {
    globalThis.__editor?.select([target]);
  }, id);
  const handle = page.locator('[data-testid="frame-editor"] [data-handle="se"]');
  await handle.waitFor();
  await page.waitForTimeout(250);
  const box = await handle.boundingBox();
  if (box === null) throw new Error('no handle');
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
}

describe.each(['barcode', 'qr'] as const)('resizing a %s frame', (kind) => {
  const id = kind === 'barcode' ? 'code' : 'qr';

  it('resizes the rendered symbol to the frame and undoes', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await page.waitForSelector(`.dsd-stage iframe`);
      await page.waitForTimeout(400);
      const before = await symbolSize(page, id);
      await resizeFromSouthEast(page, id, 10 * PX_PER_MM, 8 * PX_PER_MM);
      const after = await symbolSize(page, id);
      expect(after.w - before.w).toBeGreaterThan(8 * PX_PER_MM);
      expect(after.h - before.h).toBeGreaterThan(6 * PX_PER_MM);
      expect(Math.abs(after.svgH - after.h)).toBeLessThan(1.5);
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      await page.waitForTimeout(300);
      const restored = await symbolSize(page, id);
      expect(Math.abs(restored.h - before.h)).toBeLessThan(1.5);
    } finally {
      await page.close();
    }
  });

  it('keeps the symbol inside its frame', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await page.waitForTimeout(400);
      await resizeFromSouthEast(page, id, 5 * PX_PER_MM, -4 * PX_PER_MM);
      const size = await symbolSize(page, id);
      const frame = await page.getByTestId('frame-editor').boundingBox();
      if (frame === null) throw new Error('no frame');
      expect(Math.abs(size.h - frame.height)).toBeLessThan(2);
      expect(size.svgH).toBeLessThanOrEqual(size.h + 1);
    } finally {
      await page.close();
    }
  });
});
