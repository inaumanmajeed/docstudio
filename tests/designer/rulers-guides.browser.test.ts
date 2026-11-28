import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openGolden, openDesigner } from './support.js';
import { loadData, loadTemplate } from '../../src/designer/golden.fixture.js';

const PX_PER_MM = 96 / 25.4;

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

async function documentOf(page: Page): Promise<string> {
  return page.evaluate(() => JSON.stringify(globalThis.__editor?.getState().document ?? null));
}

async function tickError(page: Page, axis: 'x' | 'y'): Promise<number> {
  return page.evaluate((which) => {
    const ruler = document.querySelector(`[data-testid="ruler-${which}"]`);
    const stage = document.querySelector('.dsd-stage');
    const zoom = Number(ruler?.getAttribute('data-zoom'));
    const labels = ruler === null ? [] : [...ruler.querySelectorAll('text[data-mm]')];
    const label = labels[Math.floor(labels.length / 2)];
    if (ruler === null || stage === null || label === undefined) throw new Error('ruler not ready');
    const rulerRect = ruler.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const mm = Number(label.getAttribute('data-mm'));
    const expected = (which === 'x' ? stageRect.left : stageRect.top) + mm * (96 / 25.4) * zoom;
    if (which === 'x') return rulerRect.left + Number(label.getAttribute('x')) - 3 - expected;
    const match = /translate\(\S+ ([-\d.]+)\)/.exec(label.getAttribute('transform') ?? '');
    return rulerRect.top + Number(match?.[1]) + 3 - expected;
  }, axis);
}

async function stableBox(
  page: Page,
  testId: string,
): Promise<{ x: number; y: number; width: number; height: number }> {
  let previous = '';
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const box = await page.getByTestId(testId).boundingBox();
    const key = JSON.stringify(box);
    if (box !== null && key === previous) return box;
    previous = key;
    await page.waitForTimeout(60);
  }
  throw new Error('box never settled');
}

async function setZoom(page: Page, value: string): Promise<void> {
  await page.getByLabel('Zoom', { exact: true }).selectOption(value);
  await page.waitForFunction(
    (expected) =>
      document.querySelector('[data-testid="ruler-x"]')?.getAttribute('data-zoom') === expected,
    value,
  );
}

describe.each(['ltr', 'rtl'] as const)('rulers (%s)', (direction) => {
  it('draws both rulers aligned with the page coordinates', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      await page.waitForSelector('[data-testid="ruler-x"] text[data-mm]');
      expect(Math.abs(await tickError(page, 'x'))).toBeLessThan(1.5);
      expect(Math.abs(await tickError(page, 'y'))).toBeLessThan(1.5);
    } finally {
      await page.close();
    }
  });

  it('stays aligned with the page after zoom changes', async () => {
    const page = await openGolden(browser, 'flow-report', direction);
    try {
      for (const zoom of ['0.5', '1.5', '2']) {
        await setZoom(page, zoom);
        expect(Math.abs(await tickError(page, 'x'))).toBeLessThan(1.5);
        const label = await page.evaluate(() => {
          const texts = [...document.querySelectorAll('[data-testid="ruler-x"] text')];
          return texts.map((node) => Number(node.getAttribute('data-mm')));
        });
        const spacing = (label[2] ?? 0) - (label[1] ?? 0);
        expect(spacing * PX_PER_MM * Number(zoom)).toBeGreaterThanOrEqual(60);
      }
    } finally {
      await page.close();
    }
  });

  it('follows scrolling', async () => {
    const page = await openGolden(browser, 'flow-report', direction);
    try {
      await setZoom(page, '2');
      const before = await page.evaluate(() =>
        document.querySelector('[data-testid="ruler-y"] text[data-mm]')?.getAttribute('data-mm'),
      );
      await page.getByTestId('canvas').evaluate((node) => {
        node.scrollTop = 300;
      });
      await page.waitForFunction(
        (previous) =>
          document
            .querySelector('[data-testid="ruler-y"] text[data-mm]')
            ?.getAttribute('data-mm') !== previous,
        before,
      );
      expect(await page.getByTestId('canvas').evaluate((node) => node.scrollTop)).toBe(300);
      expect(Math.abs(await tickError(page, 'y'))).toBeLessThan(1.5);
    } finally {
      await page.close();
    }
  });

  it('highlights the selected element extent on both rulers', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['qr']);
      });
      await page.waitForSelector('[data-testid="ruler-range-x"]');
      const widths = await page.evaluate(() => ({
        x: Number(document.querySelector('[data-testid="ruler-range-x"]')?.getAttribute('width')),
        y: Number(document.querySelector('[data-testid="ruler-range-y"]')?.getAttribute('height')),
      }));
      expect(widths.x).toBeCloseTo(30 * PX_PER_MM, 0);
      expect(widths.y).toBeCloseTo(30 * PX_PER_MM, 0);
    } finally {
      await page.close();
    }
  });
});

describe('canvas workspace', () => {
  it('shows the page without the preview bands and leaves the output untouched', async () => {
    const page = await openGolden(browser, 'flow-report');
    try {
      await page.waitForSelector('.dsd-stage iframe');
      const chrome = await page.evaluate(() => {
        const frame = document.querySelector('.dsd-stage iframe');
        const doc = frame instanceof HTMLIFrameElement ? frame.contentDocument : null;
        if (doc === null) throw new Error('no frame');
        const sheet = doc.querySelector('.ds-sheet');
        return {
          paddingTop: getComputedStyle(doc.body).paddingTop,
          overflow: getComputedStyle(doc.documentElement).overflow,
          background: getComputedStyle(doc.documentElement).backgroundColor,
          sheetTop: sheet?.getBoundingClientRect().top,
        };
      });
      expect(chrome.paddingTop).toBe('0px');
      expect(chrome.overflow).toBe('hidden');
      expect(chrome.background).toBe('rgba(0, 0, 0, 0)');
      expect(chrome.sheetTop).toBe(0);
    } finally {
      await page.close();
    }
  });

  it('fits the page to the width and to the viewport', async () => {
    const page = await openGolden(browser, 'flow-report');
    try {
      await page.getByRole('button', { name: 'Fit width', exact: true }).click();
      await page.waitForFunction(
        () => document.querySelector('[data-testid="ruler-x"]')?.getAttribute('data-zoom') !== '1',
      );
      const fits = await page.evaluate(() => {
        const canvas = document.querySelector('[data-testid="canvas"]');
        const stage = document.querySelector('.dsd-stage')?.getBoundingClientRect();
        return { viewport: canvas?.clientWidth ?? 0, page: stage?.width ?? 0 };
      });
      expect(fits.page).toBeLessThanOrEqual(fits.viewport);
      expect(fits.page).toBeGreaterThan(fits.viewport - 40);
      await page.getByRole('button', { name: 'Fit page', exact: true }).click();
      const whole = await page.evaluate(() => {
        const canvas = document.querySelector('[data-testid="canvas"]');
        const stage = document.querySelector('.dsd-stage')?.getBoundingClientRect();
        return { viewport: canvas?.clientHeight ?? 0, page: stage?.height ?? 0 };
      });
      expect(whole.page).toBeLessThanOrEqual(whole.viewport);
    } finally {
      await page.close();
    }
  });

  it('zooms around the pointer with ctrl and the wheel', async () => {
    const page = await openGolden(browser, 'flow-report');
    try {
      const canvas = await page.getByTestId('canvas').boundingBox();
      if (canvas === null) throw new Error('no canvas');
      const point = { x: canvas.x + 300, y: canvas.y + 200 };
      const mmAt = (): Promise<{ x: number; y: number; zoom: number }> =>
        page.evaluate(
          ([px, py]) => {
            const stage = document.querySelector('.dsd-stage')?.getBoundingClientRect();
            const zoom = Number(
              document.querySelector('[data-testid="ruler-x"]')?.getAttribute('data-zoom'),
            );
            return {
              x: ((px ?? 0) - (stage?.left ?? 0)) / ((96 / 25.4) * zoom),
              y: ((py ?? 0) - (stage?.top ?? 0)) / ((96 / 25.4) * zoom),
              zoom,
            };
          },
          [point.x, point.y],
        );
      const before = await mmAt();
      await page.getByTestId('canvas').evaluate((node, at) => {
        node.dispatchEvent(
          new WheelEvent('wheel', {
            deltaY: -400,
            ctrlKey: true,
            clientX: at.x,
            clientY: at.y,
            bubbles: true,
            cancelable: true,
          }),
        );
      }, point);
      await page.waitForFunction(
        (previous) =>
          Number(document.querySelector('[data-testid="ruler-x"]')?.getAttribute('data-zoom')) !==
          previous,
        before.zoom,
      );
      const after = await mmAt();
      expect(after.zoom).toBeGreaterThan(before.zoom);
      expect(Math.abs(after.x - before.x)).toBeLessThan(1.5);
      expect(Math.abs(after.y - before.y)).toBeLessThan(1.5);
    } finally {
      await page.close();
    }
  });

  it('scrolls a selected element into view', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await setZoom(page, '4');
      await page.evaluate(() => {
        globalThis.__editor?.select(['qr']);
      });
      await page.waitForSelector('[data-testid="frame-editor"]');
      const visible = await page.evaluate(() => {
        const canvas = document.querySelector('[data-testid="canvas"]')?.getBoundingClientRect();
        const frame = document
          .querySelector('[data-testid="frame-editor"]')
          ?.getBoundingClientRect();
        return (
          canvas !== undefined &&
          frame !== undefined &&
          frame.left >= canvas.left &&
          frame.right <= canvas.right &&
          frame.top >= canvas.top &&
          frame.bottom <= canvas.bottom
        );
      });
      expect(visible).toBe(true);
    } finally {
      await page.close();
    }
  });
});

describe('alignment guides', () => {
  async function dragWho(page: Page, dy: number, release: boolean): Promise<void> {
    await page.evaluate(() => {
      globalThis.__editor?.select(['who']);
    });
    await page.getByTestId('frame-editor').waitFor();
    const box = await stableBox(page, 'frame-editor');
    const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y + dy * PX_PER_MM, { steps: 8 });
    if (release) await page.mouse.up();
  }

  it('shows several guides at once while an edge and centre line up', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await dragWho(page, 30, false);
      const lines = await page.evaluate(() =>
        [...document.querySelectorAll('.dsd-guide')].map((node) => ({
          width: node.getBoundingClientRect().width,
          height: node.getBoundingClientRect().height,
        })),
      );
      const vertical = lines.filter((line) => line.width <= 2).length;
      expect(vertical).toBeGreaterThanOrEqual(2);
      await page.mouse.up();
    } finally {
      await page.close();
    }
  });

  it('draws the guides in red and removes them when the drag ends', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await dragWho(page, 30, false);
      const colour = await page
        .locator('.dsd-guide')
        .first()
        .evaluate((node) => getComputedStyle(node).backgroundColor);
      expect(colour).toBe('rgb(240, 68, 56)');
      await page.mouse.up();
      await expect(page.locator('.dsd-guide').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('restores the frame and clears the guides when the drag is cancelled', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      const before = await documentOf(page);
      await dragWho(page, 30, false);
      await expect(page.locator('.dsd-guide').count()).resolves.toBeGreaterThan(0);
      await page.keyboard.press('Escape');
      await expect(page.locator('.dsd-guide').count()).resolves.toBe(0);
      await page.mouse.up();
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('keeps the screen snap distance constant across zoom levels', async () => {
    for (const zoom of ['0.5', '2']) {
      for (const offsetPx of [1, 14]) {
        const page = await openGolden(browser, 'certificate');
        try {
          await setZoom(page, zoom);
          await page.evaluate(() => {
            globalThis.__editor?.select(['who']);
          });
          await page.getByTestId('frame-editor').waitFor();
          const box = await stableBox(page, 'frame-editor');
          const from = { x: box.x + 40, y: box.y + box.height / 2 };
          const pxPerMm = PX_PER_MM * Number(zoom);
          await page.mouse.move(from.x, from.y);
          await page.mouse.down();
          await page.mouse.move(from.x, from.y + 30 * pxPerMm + offsetPx, { steps: 6 });
          await page.mouse.up();
          const y = await page.evaluate(() => {
            const frame = globalThis.__editor?.getState().index.entries.get('who')?.node['frame'];
            return typeof frame === 'object' && frame !== null && !Array.isArray(frame)
              ? frame['y']
              : undefined;
          });
          if (offsetPx === 1) expect(y).toBe(110);
          else expect(y).not.toBe(110);
        } finally {
          await page.close();
        }
      }
    }
  });

  it('undoes and redoes a snapped move', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      const before = await documentOf(page);
      await dragWho(page, 30, true);
      const moved = await documentOf(page);
      expect(moved).not.toBe(before);
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(before);
      expect(await page.evaluate(() => globalThis.__editor?.redo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(moved);
    } finally {
      await page.close();
    }
  });
});

describe('toolbox layout', () => {
  it('keeps every label on one line at a consistent height', async () => {
    const page = await openDesigner(browser, {
      template: loadTemplate('invoice'),
      data: loadData('invoice'),
    });
    try {
      const tiles = await page.evaluate(() =>
        [...document.querySelectorAll('[data-tool]')].map((node) => {
          const label = node.querySelector('span');
          return {
            name: node.getAttribute('data-tool'),
            height: node.getBoundingClientRect().height,
            text: label?.textContent ?? '',
            lines: label === null ? 0 : Math.round(label.getBoundingClientRect().height / 16),
            overflow: label === null ? 0 : label.scrollWidth - label.clientWidth,
          };
        }),
      );
      expect(tiles.length).toBeGreaterThan(8);
      expect(new Set(tiles.map((tile) => tile.height)).size).toBe(1);
      for (const tile of tiles) {
        expect(tile.lines, tile.name ?? '').toBeLessThanOrEqual(1);
        expect(tile.overflow, tile.name ?? '').toBeLessThanOrEqual(0);
      }
      expect(tiles.map((tile) => tile.text)).toContain('Page number');
      expect(tiles.map((tile) => tile.text)).toContain('Fixed region');
    } finally {
      await page.close();
    }
  });
});

describe('ruler feedback while dragging', () => {
  it('shows a red pointer marker with the coordinate on both rulers during a toolbox drag', async () => {
    const page = await openGolden(browser, 'flow-report');
    try {
      const tool = await page.locator('[data-tool="text"]').boundingBox();
      const canvas = await page.getByTestId('canvas').boundingBox();
      if (tool === null || canvas === null) throw new Error('missing');
      await page.mouse.move(tool.x + 20, tool.y + 15);
      await page.mouse.down();
      await page.mouse.move(tool.x + 50, tool.y + 30, { steps: 4 });
      await page.mouse.move(canvas.x + 300, canvas.y + 200, { steps: 8 });
      await page.waitForSelector('[data-testid="ruler-marker-x"]');
      await page.waitForSelector('[data-testid="ruler-marker-y"]');
      const marks = await page.evaluate(() => ({
        x: Number(
          document.querySelector('[data-testid="ruler-marker-x"]')?.getAttribute('data-mm'),
        ),
        y: Number(
          document.querySelector('[data-testid="ruler-marker-y"]')?.getAttribute('data-mm'),
        ),
        colour: getComputedStyle(
          document.querySelector('[data-testid="ruler-marker-x"] line') ?? document.body,
        ).stroke,
      }));
      const expected = await page.evaluate(() => {
        const stage = document.querySelector('.dsd-stage')?.getBoundingClientRect();
        return stage === undefined ? undefined : { left: stage.left, top: stage.top };
      });
      expect(Math.abs(marks.x - (canvas.x + 300 - (expected?.left ?? 0)) / PX_PER_MM)).toBeLessThan(
        1,
      );
      expect(Math.abs(marks.y - (canvas.y + 200 - (expected?.top ?? 0)) / PX_PER_MM)).toBeLessThan(
        1,
      );
      expect(marks.colour).toBe('rgb(240, 68, 56)');
      await page.mouse.up();
    } finally {
      await page.close();
    }
  });

  it('moves the selection range on the rulers while a frame is dragged', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['qr']);
      });
      await page.getByTestId('frame-editor').waitFor();
      const startRange = async (): Promise<number> =>
        page.evaluate(() =>
          Number(document.querySelector('[data-testid="ruler-range-x"]')?.getAttribute('x')),
        );
      const before = await startRange();
      const box = await stableBox(page, 'frame-editor');
      const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x + 12 * PX_PER_MM, from.y, { steps: 6 });
      const during = await startRange();
      expect(during - before).toBeGreaterThan(8 * PX_PER_MM);
      await page.mouse.up();
    } finally {
      await page.close();
    }
  });
});
