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

function open(
  width: number,
  height: number,
  extra: { initialFit?: 'width' | 'page'; touch?: boolean; name?: 'certificate' | 'invoice' } = {},
): Promise<Page> {
  const name = extra.name ?? 'certificate';
  return openDesigner(browser, {
    template: loadTemplate(name),
    data: loadData(name),
    viewport: { width, height },
    ...(extra.initialFit === undefined ? {} : { initialFit: extra.initialFit }),
    ...(extra.touch === true ? { touch: true } : {}),
  });
}

function panels(page: Page): Promise<{ start: string | undefined; end: string | undefined }> {
  return page.evaluate(() => {
    const main = document.querySelector('.dsd-main');
    return {
      start: main?.getAttribute('data-start') ?? undefined,
      end: main?.getAttribute('data-end') ?? undefined,
    };
  });
}

function metrics(page: Page): Promise<{
  docX: boolean;
  canvasW: number;
  canvasScrollX: boolean;
  canvasScrollY: boolean;
  zoom: number;
  pageW: number;
  pageH: number;
  canvasH: number;
}> {
  return page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="canvas"]');
    const stage = document.querySelector('.dsd-stage')?.getBoundingClientRect();
    const element = document.documentElement;
    if (canvas === null || stage === undefined) throw new Error('not ready');
    return {
      docX: element.scrollWidth > window.innerWidth + 1,
      canvasW: document.querySelector('.dsd-workspace')?.getBoundingClientRect().width ?? 0,
      canvasH: canvas.clientHeight,
      canvasScrollX: canvas.scrollWidth > canvas.clientWidth + 1,
      canvasScrollY: canvas.scrollHeight > canvas.clientHeight + 1,
      zoom: Number(document.querySelector('[data-testid="ruler-x"]')?.getAttribute('data-zoom')),
      pageW: stage.width,
      pageH: stage.height,
    };
  });
}

describe('breakpoints and panels', () => {
  it('shows both panels on a large window', async () => {
    const page = await open(1600, 900);
    try {
      expect(await panels(page)).toEqual({ start: 'open', end: 'open' });
    } finally {
      await page.close();
    }
  });

  it('starts compact windows canvas-first and keeps the toggles discoverable', async () => {
    const page = await open(1000, 800);
    try {
      expect(await panels(page)).toEqual({ start: 'closed', end: 'open' });
      await page.getByRole('button', { name: 'Tools panel', exact: true }).click();
      expect(await panels(page)).toEqual({ start: 'open', end: 'open' });
      expect((await metrics(page)).canvasW).toBeGreaterThanOrEqual(360);
    } finally {
      await page.close();
    }
  });

  it('turns the panels into drawers below 900px with a scrim and Escape to close', async () => {
    const page = await open(800, 900);
    try {
      expect(await panels(page)).toEqual({ start: 'closed', end: 'closed' });
      expect((await metrics(page)).docX).toBe(false);
      await page.getByRole('button', { name: 'Tools panel', exact: true }).click();
      expect(await panels(page)).toEqual({ start: 'open', end: 'closed' });
      await expect(page.locator('.dsd-scrim').count()).resolves.toBe(1);
      await page.keyboard.press('Escape');
      expect(await panels(page)).toEqual({ start: 'closed', end: 'closed' });
      await page.getByRole('button', { name: 'Properties panel', exact: true }).click();
      expect(await panels(page)).toEqual({ start: 'closed', end: 'open' });
      await page.locator('.dsd-scrim').click({ position: { x: 20, y: 300 } });
      expect(await panels(page)).toEqual({ start: 'closed', end: 'closed' });
    } finally {
      await page.close();
    }
  });

  it('closes the drawer after a tool inserts a component on a narrow screen', async () => {
    const page = await open(390, 844, { touch: true });
    try {
      await page.getByRole('button', { name: 'Tools panel', exact: true }).tap();
      const before = await page.locator('[data-layer]').count();
      await page.locator('[data-tool="text"]').tap();
      await page.waitForFunction(
        (count) => document.querySelectorAll('[data-layer]').length > count,
        before,
      );
      expect((await panels(page)).start).toBe('closed');
    } finally {
      await page.close();
    }
  });

  it('reflows when the window crosses the breakpoint', async () => {
    const page = await open(1400, 900);
    try {
      await page.setViewportSize({ width: 700, height: 900 });
      await page.waitForFunction(
        () => document.querySelector('.dsd-main')?.getAttribute('data-start') === 'closed',
      );
      await page.waitForFunction(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      );
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.waitForFunction(
        () => document.querySelector('.dsd-main')?.getAttribute('data-start') === 'open',
      );
    } finally {
      await page.close();
    }
  });

  it('never lets the panels squeeze the canvas below its minimum', async () => {
    const page = await open(1100, 800);
    try {
      const splitter = page.getByRole('separator', { name: 'Resize layers panel' });
      await splitter.focus();
      await page.keyboard.press('End');
      expect((await metrics(page)).canvasW).toBeGreaterThanOrEqual(360);
      const end = page.getByRole('separator', { name: 'Resize inspector panel' });
      await end.focus();
      await page.keyboard.press('End');
      expect((await metrics(page)).canvasW).toBeGreaterThanOrEqual(360);
    } finally {
      await page.close();
    }
  });

  it('restores the panel width when a resize drag is cancelled with Escape', async () => {
    const page = await open(1600, 900);
    try {
      const splitter = page.getByRole('separator', { name: 'Resize layers panel' });
      const before = await splitter.getAttribute('aria-valuenow');
      const box = await splitter.boundingBox();
      if (box === null) throw new Error('no splitter');
      await page.mouse.move(box.x + 3, box.y + 100);
      await page.mouse.down();
      await page.mouse.move(box.x + 100, box.y + 100, { steps: 6 });
      expect(await splitter.getAttribute('aria-valuenow')).not.toBe(before);
      await page.keyboard.press('Escape');
      await page.mouse.up();
      expect(await splitter.getAttribute('aria-valuenow')).toBe(before);
    } finally {
      await page.close();
    }
  });
});

describe('no accidental overflow', () => {
  it('never scrolls the application horizontally from 360px to 1920px', async () => {
    for (const width of [360, 390, 480, 600, 768, 900, 1024, 1280, 1600, 1920]) {
      const page = await open(width, 800);
      try {
        expect((await metrics(page)).docX, String(width)).toBe(false);
      } finally {
        await page.close();
      }
    }
  });

  it('keeps the rulers as wide as the canvas', async () => {
    for (const width of [390, 800, 1280, 1920]) {
      const page = await open(width, 800);
      try {
        const widths = await page.evaluate(() => ({
          ruler: document.querySelector('[data-testid="ruler-x"]')?.getBoundingClientRect().width,
          canvas: document.querySelector('[data-testid="canvas"]')?.getBoundingClientRect().width,
        }));
        expect(Math.abs((widths.ruler ?? 0) - (widths.canvas ?? 1)), String(width)).toBeLessThan(2);
      } finally {
        await page.close();
      }
    }
  });
});

describe('fit modes', () => {
  it('opens fitted to the width without a horizontal scrollbar and never above 100%', async () => {
    for (const width of [1280, 1600, 1920]) {
      const page = await open(width, 900, { initialFit: 'width' });
      try {
        await page.waitForFunction(
          () =>
            document.querySelector('[data-testid="ruler-x"]')?.getAttribute('data-zoom') !== '1' ||
            window.innerWidth > 1700,
        );
        const m = await metrics(page);
        expect(m.canvasScrollX, String(width)).toBe(false);
        expect(m.zoom, String(width)).toBeLessThanOrEqual(1);
        expect(m.pageW, String(width)).toBeLessThanOrEqual(m.canvasW);
      } finally {
        await page.close();
      }
    }
  });

  it('refits when the canvas width changes until the user picks a zoom', async () => {
    const page = await open(1600, 900, { initialFit: 'width' });
    try {
      await page.waitForFunction(
        () => document.querySelector('[data-testid="ruler-x"]')?.getAttribute('data-zoom') !== '1',
      );
      const first = await metrics(page);
      await page.setViewportSize({ width: 1300, height: 900 });
      await page.waitForFunction(
        (previous) =>
          document.querySelector('[data-testid="ruler-x"]')?.getAttribute('data-zoom') !==
          String(previous),
        first.zoom,
      );
      const second = await metrics(page);
      expect(second.zoom).toBeLessThan(first.zoom);
      expect(second.canvasScrollX).toBe(false);
      await page.getByLabel('Zoom', { exact: true }).selectOption('1');
      await page.setViewportSize({ width: 1700, height: 900 });
      await page.waitForTimeout(400);
      expect((await metrics(page)).zoom).toBe(1);
    } finally {
      await page.close();
    }
  });

  it('refits when a panel is toggled', async () => {
    const page = await open(1600, 900, { initialFit: 'width' });
    try {
      await page.waitForFunction(
        () => document.querySelector('[data-testid="ruler-x"]')?.getAttribute('data-zoom') !== '1',
      );
      const before = await metrics(page);
      await page.getByRole('button', { name: 'Properties panel', exact: true }).click();
      await page.waitForFunction(
        (previous) =>
          document.querySelector('[data-testid="ruler-x"]')?.getAttribute('data-zoom') !==
          String(previous),
        before.zoom,
      );
      const after = await metrics(page);
      expect(after.zoom).toBeGreaterThan(before.zoom);
      expect(after.canvasScrollX).toBe(false);
    } finally {
      await page.close();
    }
  });

  it('fits the page to both the width and the height of the usable space', async () => {
    const page = await open(1400, 700);
    try {
      await page.getByRole('button', { name: 'Fit page', exact: true }).click();
      await page.waitForTimeout(400);
      const m = await metrics(page);
      expect(m.pageW).toBeLessThanOrEqual(m.canvasW);
      expect(m.pageH).toBeLessThanOrEqual(m.canvasH);
      expect(m.canvasScrollX).toBe(false);
      expect(m.canvasScrollY).toBe(false);
    } finally {
      await page.close();
    }
  });
});

describe('page fit leaves nothing to scroll', () => {
  it('opens fitted to the page without any canvas scrollbar', async () => {
    for (const [width, height] of [
      [1680, 763],
      [1512, 785],
      [1366, 700],
      [1280, 720],
      [1100, 650],
    ] as const) {
      const page = await open(width, height, { initialFit: 'page' });
      try {
        await page.waitForFunction(
          () =>
            document.querySelector('[data-testid="ruler-x"]')?.getAttribute('data-zoom') !== '1',
        );
        await page.waitForTimeout(200);
        const m = await metrics(page);
        expect(m.canvasScrollX, `${String(width)}x${String(height)}`).toBe(false);
        expect(m.canvasScrollY, `${String(width)}x${String(height)}`).toBe(false);
        const overflow = await page.evaluate(() => {
          const canvas = document.querySelector('[data-testid="canvas"]');
          return canvas === null
            ? ''
            : `${getComputedStyle(canvas).overflowX}/${getComputedStyle(canvas).overflowY}`;
        });
        expect(overflow).toBe('hidden/hidden');
      } finally {
        await page.close();
      }
    }
  });
});

describe('scrollbars return only when the page exceeds the canvas', () => {
  it('turns scrolling back on once the zoom makes the page larger than the workspace', async () => {
    const page = await open(1512, 785, { initialFit: 'page' });
    try {
      await page.waitForFunction(
        () => document.querySelector('[data-testid="ruler-x"]')?.getAttribute('data-zoom') !== '1',
      );
      await page.getByLabel('Zoom', { exact: true }).selectOption('2');
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => {
        const canvas = document.querySelector('[data-testid="canvas"]');
        return canvas === null
          ? ''
          : `${getComputedStyle(canvas).overflowX}/${getComputedStyle(canvas).overflowY}`;
      });
      expect(overflow).toBe('auto/auto');
    } finally {
      await page.close();
    }
  });
});

describe('view targets', () => {
  it('shows the whole page, on white, in screen, print and pdf views', async () => {
    const page = await open(1600, 1000);
    try {
      for (const label of ['Screen', 'Print', 'PDF', 'Screen']) {
        await page.getByRole('radio', { name: label, exact: true }).click();
        await page.waitForTimeout(500);
        const view = await page.evaluate(() => {
          const frame = document.querySelector('.dsd-stage iframe');
          const doc = frame instanceof HTMLIFrameElement ? frame.contentDocument : null;
          const host = document.querySelector('.dsd-stage > div');
          if (frame === null || doc === null || host === null) throw new Error('no frame');
          const element = doc.documentElement;
          const probe = document.createElement('canvas');
          probe.width = 1;
          probe.height = 1;
          return {
            clippedX: element.scrollWidth > frame.clientWidth + 1,
            clippedY: element.scrollHeight > frame.clientHeight + 1,
            width: frame.clientWidth,
            background: getComputedStyle(host).backgroundColor,
          };
        });
        expect(view.clippedX, label).toBe(false);
        expect(view.clippedY, label).toBe(false);
        expect(view.width, label).toBeGreaterThanOrEqual(1100);
        expect(view.background, label).toBe('rgb(255, 255, 255)');
      }
    } finally {
      await page.close();
    }
  });
});

describe('independent scrolling', () => {
  it('scrolls the toolbox and layers separately and keeps the inspector independent', async () => {
    const page = await open(1400, 500);
    try {
      const scrollers = await page.evaluate(() => {
        const toolbox = document.querySelector('.dsd-toolbox');
        const layers = document.querySelector('.dsd-layers');
        const left = document.querySelector('.dsd-side:not(.dsd-right)');
        const right = document.querySelector('.dsd-right');
        if (toolbox === null || layers === null || left === null || right === null) {
          throw new Error('missing');
        }
        return {
          toolbox: getComputedStyle(toolbox).overflowY,
          layers: getComputedStyle(layers).overflowY,
          left: getComputedStyle(left).overflowY,
          right: getComputedStyle(right).overflowY,
        };
      });
      expect(scrollers).toEqual({ toolbox: 'auto', layers: 'auto', left: 'hidden', right: 'auto' });
      const moved = await page.evaluate(() => {
        const toolbox = document.querySelector('.dsd-toolbox');
        const layers = document.querySelector('.dsd-layers');
        if (toolbox === null || layers === null) throw new Error('missing');
        const before = layers.scrollTop;
        toolbox.scrollTop = 80;
        return { toolbox: toolbox.scrollTop, layersChanged: layers.scrollTop !== before };
      });
      expect(moved.toolbox).toBeGreaterThan(0);
      expect(moved.layersChanged).toBe(false);
    } finally {
      await page.close();
    }
  });

  it('forwards wheel scrolling from the page to the canvas and not the application', async () => {
    const page = await open(1400, 600);
    try {
      const target = await page.getByTestId('canvas').boundingBox();
      if (target === null) throw new Error('no canvas');
      await page.mouse.move(target.x + 300, target.y + 200);
      await page.mouse.wheel(0, 200);
      await page.waitForFunction(
        () => (document.querySelector('[data-testid="canvas"]')?.scrollTop ?? 0) > 0,
      );
      expect(await page.evaluate(() => document.documentElement.scrollTop)).toBe(0);
    } finally {
      await page.close();
    }
  });
});

describe('inspector width adaptation', () => {
  it('stacks property labels above their inputs when the panel is narrow', async () => {
    const page = await open(1400, 900);
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['who']);
      });
      await page.getByRole('separator', { name: 'Resize inspector panel' }).focus();
      await page.keyboard.press('Home');
      const columns = await page.evaluate(
        () =>
          getComputedStyle(document.querySelector('.dsd-field') ?? document.body)
            .gridTemplateColumns,
      );
      expect(columns.split(' ').length).toBe(1);
      await page.keyboard.press('End');
      const wide = await page.evaluate(
        () =>
          getComputedStyle(document.querySelector('.dsd-field') ?? document.body)
            .gridTemplateColumns,
      );
      expect(wide.split(' ').length).toBe(2);
    } finally {
      await page.close();
    }
  });
});
