import type { Browser, Locator, Page } from 'playwright';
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

function parseRecord(text: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(text);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new TypeError('expected an object');
  }
  return Object.fromEntries(Object.entries(parsed));
}

async function documentOf(page: Page): Promise<string> {
  return page.evaluate(() => JSON.stringify(globalThis.__editor?.getState().document ?? null));
}

async function bodyIds(page: Page): Promise<string[]> {
  const document = parseRecord(await documentOf(page));
  const body = document['body'];
  if (!Array.isArray(body)) return [];
  return body.flatMap((node: unknown) => {
    if (typeof node !== 'object' || node === null) return [];
    const id: unknown = Reflect.get(node, 'id');
    return typeof id === 'string' ? [id] : [];
  });
}

async function nodeCount(page: Page): Promise<number> {
  return page.evaluate(() => globalThis.__editor?.getState().index.entries.size ?? 0);
}

async function frameOf(page: Page, id: string): Promise<Record<string, number>> {
  const text = await page.evaluate(
    (target) =>
      JSON.stringify(
        globalThis.__editor?.getState().index.entries.get(target)?.node['frame'] ?? null,
      ),
    id,
  );
  const frame = parseRecord(text);
  return Object.fromEntries(
    Object.entries(frame).flatMap(([key, value]) =>
      typeof value === 'number' ? [[key, value]] : [],
    ),
  );
}

async function undo(page: Page): Promise<boolean> {
  return page.evaluate(() => globalThis.__editor?.undo() ?? false);
}

async function select(page: Page, id: string): Promise<Locator> {
  await page.evaluate((target) => {
    globalThis.__editor?.select([target]);
  }, id);
  const editor = page.getByTestId('frame-editor');
  await editor.waitFor();
  return editor;
}

async function center(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error('element has no box');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  options: { release?: boolean } = {},
): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  if (options.release ?? true) await page.mouse.up();
}

describe('insert and reorder with the pointer and keyboard', () => {
  it('drags a toolbox item onto the canvas as one undoable step', async () => {
    const page = await openGolden(browser, 'flow-report');
    try {
      const before = await documentOf(page);
      const count = await nodeCount(page);
      const canvas = await page.getByTestId('canvas').boundingBox();
      if (canvas === null) throw new Error('no canvas');
      const tool = page.locator('[data-tool="text"]');
      await drag(
        page,
        await center(tool),
        { x: canvas.x + 300, y: canvas.y + 200 },
        { release: false },
      );
      await expect(page.getByTestId('drop-indicator').count()).resolves.toBe(1);
      await page.mouse.up();
      expect(await nodeCount(page)).toBe(count + 1);
      expect(await undo(page)).toBe(true);
      expect(await documentOf(page)).toBe(before);
      expect(await nodeCount(page)).toBe(count);
    } finally {
      await page.close();
    }
  });

  it('refuses a drop outside the page with an announcement and no state change', async () => {
    const page = await openGolden(browser, 'flow-report');
    try {
      const before = await documentOf(page);
      const canvas = await page.getByTestId('canvas').boundingBox();
      if (canvas === null) throw new Error('no canvas');
      const tool = page.locator('[data-tool="text"]');
      await drag(page, await center(tool), {
        x: canvas.x + canvas.width - 8,
        y: canvas.y + 200,
      });
      await expect(page.locator('.dsd-live').textContent()).resolves.toContain('Change refused');
      expect(await documentOf(page)).toBe(before);
      expect(await page.evaluate(() => globalThis.__editor?.getState().canUndo ?? true)).toBe(
        false,
      );
    } finally {
      await page.close();
    }
  });

  it('inserts from the toolbox with the keyboard at the selection', async () => {
    const page = await openGolden(browser, 'flow-report');
    try {
      const count = await nodeCount(page);
      await page.evaluate(() => {
        globalThis.__editor?.select(['summary']);
      });
      await page.locator('[data-tool="text"]').focus();
      await page.keyboard.press('Enter');
      expect(await nodeCount(page)).toBe(count + 1);
      await expect(page.locator('.dsd-live').textContent()).resolves.toContain('Inserted');
    } finally {
      await page.close();
    }
  });

  it('reorders by dragging a layer row and undoes in one step', async () => {
    const page = await openGolden(browser, 'flow-report');
    try {
      const before = await documentOf(page);
      const original = await bodyIds(page);
      const first = page.locator('[data-layer="h1"]');
      const last = page.locator('[data-layer="flagged"]');
      const firstBox = await first.boundingBox();
      const lastBox = await last.boundingBox();
      if (firstBox === null || lastBox === null) throw new Error('no row');
      await drag(
        page,
        { x: firstBox.x + 20, y: firstBox.y + firstBox.height / 2 },
        { x: lastBox.x + 40, y: lastBox.y + lastBox.height - 2 },
      );
      const after = await bodyIds(page);
      expect(after).not.toEqual(original);
      expect(after.at(-1)).toBe('h1');
      expect(await undo(page)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('reorders on the canvas with the move handle and undoes in one step', async () => {
    const page = await openGolden(browser, 'flow-report');
    try {
      const before = await documentOf(page);
      const original = await bodyIds(page);
      await page.evaluate(() => {
        globalThis.__editor?.select(['summary']);
      });
      const handle = page.getByLabel('Drag to reorder');
      await handle.waitFor();
      const target = await page.evaluate(() => {
        const frame = document.querySelector('iframe');
        const element = frame?.contentDocument?.querySelector('[data-ds-id="h1"]');
        if (frame === null || element === null || element === undefined) return undefined;
        const frameRect = frame.getBoundingClientRect();
        const rect = element.getBoundingClientRect();
        return { x: frameRect.left + rect.left + 20, y: frameRect.top + rect.top + 2 };
      });
      if (target === undefined) throw new Error('no target');
      await drag(page, await center(handle), target);
      const after = await bodyIds(page);
      expect(after).not.toEqual(original);
      expect(after[0]).toBe('summary');
      expect(await undo(page)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('reorders a layer with Alt and the arrow keys', async () => {
    const page = await openGolden(browser, 'flow-report');
    try {
      const original = await bodyIds(page);
      await page.locator('[data-layer="h1"]').focus();
      await page.keyboard.press('Alt+ArrowDown');
      const after = await bodyIds(page);
      expect(after[1]).toBe('h1');
      expect(after[0]).toBe(original[1]);
    } finally {
      await page.close();
    }
  });

  it('announces undo and redo', async () => {
    const page = await openGolden(browser, 'flow-report');
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['summary']);
      });
      await page.locator('[data-tool="text"]').focus();
      await page.keyboard.press('Enter');
      await page.getByRole('button', { name: 'Undo' }).click();
      await expect(page.locator('.dsd-live').textContent()).resolves.toContain('Undone');
      await page.getByRole('button', { name: 'Redo' }).click();
      await expect(page.locator('.dsd-live').textContent()).resolves.toContain('Redone');
    } finally {
      await page.close();
    }
  });
});

describe.each(['ltr', 'rtl'] as const)('fixed region frames with %s chrome', (direction) => {
  it('moves a frame in millimetres from the physical left and top as one undo step', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      const before = await documentOf(page);
      const start = await frameOf(page, 'title');
      const editor = await select(page, 'title');
      const from = await center(editor);
      await page.keyboard.down('Alt');
      await drag(page, from, { x: from.x + 10 * PX_PER_MM, y: from.y + 5 * PX_PER_MM });
      await page.keyboard.up('Alt');
      const moved = await frameOf(page, 'title');
      expect(moved['x']).toBeCloseTo((start['x'] ?? 0) + 10, 1);
      expect(moved['y']).toBeCloseTo((start['y'] ?? 0) + 5, 1);
      expect(await undo(page)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('resizes from the south east handle to one decimal of precision', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      const before = await documentOf(page);
      await select(page, 'qr');
      const handle = page.locator('[data-testid="frame-editor"] [data-handle="se"]');
      const from = await center(handle);
      await page.keyboard.down('Alt');
      await drag(page, from, { x: from.x + 10 * PX_PER_MM, y: from.y + 5 * PX_PER_MM });
      await page.keyboard.up('Alt');
      const resized = await frameOf(page, 'qr');
      expect(resized['w']).toBeCloseTo(40, 1);
      expect(resized['h']).toBeCloseTo(35, 1);
      expect(resized['x']).toBeCloseTo(20, 1);
      expect(Math.round((resized['w'] ?? 0) * 10) / 10).toBe(resized['w']);
      expect(await undo(page)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('snaps to a sibling edge within the tolerance and shows a guide', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      const editor = await select(page, 'who');
      const from = await center(editor);
      await drag(page, from, { x: from.x - 11 * PX_PER_MM, y: from.y }, { release: false });
      await expect(page.locator('.dsd-guide').count()).resolves.toBeGreaterThan(0);
      await page.mouse.up();
      const snapped = await frameOf(page, 'who');
      expect(snapped['x']).toBe(8);
    } finally {
      await page.close();
    }
  });

  it('does not snap beyond the tolerance when Alt is held', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      const editor = await select(page, 'who');
      const from = await center(editor);
      await page.keyboard.down('Alt');
      await drag(page, from, { x: from.x - 10.4 * PX_PER_MM, y: from.y });
      await page.keyboard.up('Alt');
      const free = await frameOf(page, 'who');
      expect(free['x']).toBeCloseTo(9.6, 1);
    } finally {
      await page.close();
    }
  });

  it('rotates in fixed steps and undoes exactly', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      const before = await documentOf(page);
      await select(page, 'qr');
      const handle = page.locator('[data-testid="frame-editor"] [data-handle="rotate"]');
      const from = await center(handle);
      const box = await page.getByTestId('frame-editor').boundingBox();
      if (box === null) throw new Error('no frame');
      await drag(page, from, { x: box.x + box.width + 80, y: box.y + box.height / 2 });
      const rotated = await frameOf(page, 'qr');
      expect(rotated['rotate']).toBeDefined();
      expect((rotated['rotate'] ?? 1) % 15).toBe(0);
      expect(await undo(page)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('nudges with the arrow keys and coalesces repeated nudges into one undo step', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      const before = await documentOf(page);
      const start = await frameOf(page, 'title');
      const editor = await select(page, 'title');
      await editor.focus();
      for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowRight');
      const nudged = await frameOf(page, 'title');
      expect((nudged['x'] ?? 0) - (start['x'] ?? 0)).toBeGreaterThan(0);
      expect(await undo(page)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('keeps a frame within the documented overshoot of its region', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      const editor = await select(page, 'qr');
      const from = await center(editor);
      await page.keyboard.down('Alt');
      await drag(page, from, { x: from.x + 600 * PX_PER_MM, y: from.y + 600 * PX_PER_MM });
      await page.keyboard.up('Alt');
      const clamped = await frameOf(page, 'qr');
      expect((clamped['x'] ?? 0) + (clamped['w'] ?? 0)).toBeLessThanOrEqual(297 + 5.1);
      expect((clamped['y'] ?? 0) + (clamped['h'] ?? 0)).toBeLessThanOrEqual(210 + 5.1);
    } finally {
      await page.close();
    }
  });
});
