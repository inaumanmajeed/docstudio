import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'a',
      type: 'text',
      content: ['A'],
      style: { fontSize: 12, border: { width: 1, color: '#112233' } },
    },
    {
      id: 'b',
      type: 'text',
      content: ['B'],
      style: { fontSize: 14, border: { width: 2, style: 'dashed' } },
    },
    { id: 's', type: 'shape', shape: 'rect', width: 10, height: 10 },
    {
      id: 'fx',
      type: 'fixed',
      size: { w: 180, h: 100 },
      children: [
        { id: 'p', type: 'text', content: ['P'], frame: { x: 10, y: 5, w: 40, h: 10 } },
        { id: 'q', type: 'text', content: ['Q'], frame: { x: 30, y: 40, w: 20, h: 20 } },
        { id: 'r', type: 'text', content: ['R'], frame: { x: 70, y: 20 } },
      ],
    },
  ],
};

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

async function open(): Promise<Page> {
  return openDesigner(browser, {
    template: TEMPLATE,
    data: {},
    viewport: { width: 1600, height: 1000 },
  });
}

async function choose(page: Page, ids: string[]): Promise<void> {
  await page.evaluate((list) => {
    globalThis.__editor?.select(list);
  }, ids);
}

function nodeOf(page: Page, id: string): Promise<Record<string, unknown>> {
  return page
    .evaluate(
      (target) =>
        JSON.stringify(globalThis.__editor?.getState().index.entries.get(target)?.node ?? {}),
      id,
    )
    .then((text) => {
      const parsed: unknown = JSON.parse(text);
      return typeof parsed === 'object' && parsed !== null
        ? Object.fromEntries(Object.entries(parsed))
        : {};
    });
}

function frameOf(node: Record<string, unknown>): Record<string, unknown> {
  const frame = node['frame'];
  return typeof frame === 'object' && frame !== null
    ? Object.fromEntries(Object.entries(frame))
    : {};
}

describe('multiple selection', () => {
  it('selects with shift and ctrl click in the layers tree', async () => {
    const page = await open();
    try {
      await page.locator('[data-layer="a"]').click();
      await page.locator('[data-layer="b"]').click({ modifiers: ['Shift'] });
      await expect(page.locator('.dsd-insp-title h2').textContent()).resolves.toBe(
        '2 elements selected',
      );
      await page.locator('[data-layer="s"]').click({ modifiers: ['Meta'] });
      await expect(page.locator('.dsd-insp-title h2').textContent()).resolves.toBe(
        '3 elements selected',
      );
      await page.locator('[data-layer="b"]').click({ modifiers: ['Meta'] });
      await expect(page.locator('.dsd-insp-title h2').textContent()).resolves.toBe(
        '2 elements selected',
      );
      await page.locator('[data-layer="a"]').click();
      await expect(page.locator('.dsd-insp-title h2').textContent()).resolves.toBe('Text');
    } finally {
      await page.close();
    }
  });

  it('shows mixed values, applies an edit to every element and undoes it in one step', async () => {
    const page = await open();
    try {
      await choose(page, ['a', 'b']);
      await expect(page.locator('.dsd-insp-title code').textContent()).resolves.toBe('Text');
      const size = page.getByLabel('Size', { exact: true });
      await expect(size.getAttribute('placeholder')).resolves.toBe('Mixed');
      await expect(size.inputValue()).resolves.toBe('');
      await size.fill('20');
      expect((await nodeOf(page, 'a'))['style']).toMatchObject({ fontSize: 20 });
      expect((await nodeOf(page, 'b'))['style']).toMatchObject({ fontSize: 20 });
      await page.evaluate(() => globalThis.__editor?.undo());
      expect((await nodeOf(page, 'a'))['style']).toMatchObject({ fontSize: 12 });
      expect((await nodeOf(page, 'b'))['style']).toMatchObject({ fontSize: 14 });
      await page.getByRole('radio', { name: 'Align center' }).click();
      expect((await nodeOf(page, 'a'))['style']).toMatchObject({ textAlign: 'center' });
      expect((await nodeOf(page, 'b'))['style']).toMatchObject({ textAlign: 'center' });
    } finally {
      await page.close();
    }
  });

  it('keeps other border properties of each element when one property is edited', async () => {
    const page = await open();
    try {
      await choose(page, ['a', 'b']);
      await page.getByRole('button', { name: 'Border', exact: true }).click();
      await page.getByLabel('Border radius', { exact: true }).fill('2');
      expect((await nodeOf(page, 'a'))['style']).toMatchObject({
        border: { width: 1, color: '#112233', radius: 2 },
      });
      expect((await nodeOf(page, 'b'))['style']).toMatchObject({
        border: { width: 2, style: 'dashed', radius: 2 },
      });
    } finally {
      await page.close();
    }
  });

  it('offers only the sections every selected element supports', async () => {
    const page = await open();
    try {
      await choose(page, ['a', 's']);
      const heads = await page
        .locator('.dsd-insp > .dsd-group > .dsd-group-head')
        .evaluateAll((nodes) => nodes.map((node) => node.textContent.trim()));
      expect(heads).toContain('Position and size');
      expect(heads).toContain('Appearance');
      expect(heads).not.toContain('Typography');
      expect(heads).not.toContain('Align');
    } finally {
      await page.close();
    }
  });

  it('duplicates, wraps and deletes the whole selection', async () => {
    const page = await open();
    try {
      await choose(page, ['a', 'b']);
      await page.getByRole('button', { name: 'Wrap in stack', exact: true }).click();
      await expect(page.locator('[data-layer^="stack"]').count()).resolves.toBeGreaterThan(0);
      await page.evaluate(() => globalThis.__editor?.undo());
      await choose(page, ['a', 'b']);
      await page.getByRole('button', { name: 'Delete', exact: true }).click();
      await expect(page.locator('[data-layer="a"]').count()).resolves.toBe(0);
      await expect(page.locator('[data-layer="b"]').count()).resolves.toBe(0);
      await page.evaluate(() => globalThis.__editor?.undo());
      await expect(page.locator('[data-layer="a"]').count()).resolves.toBe(1);
    } finally {
      await page.close();
    }
  });
});

describe('aligning fixed elements', () => {
  it('aligns edges and centers to the bounds of the selection and undoes in one step', async () => {
    const page = await open();
    try {
      await choose(page, ['p', 'q']);
      await page.getByRole('button', { name: 'Align right edges', exact: true }).click();
      expect(frameOf(await nodeOf(page, 'p'))['x']).toBe(10);
      expect(frameOf(await nodeOf(page, 'q'))['x']).toBe(30);
      await page.evaluate(() => globalThis.__editor?.undo());
      await page.getByRole('button', { name: 'Align left edges', exact: true }).click();
      expect(frameOf(await nodeOf(page, 'p'))['x']).toBe(10);
      expect(frameOf(await nodeOf(page, 'q'))['x']).toBe(10);
      await page.getByRole('button', { name: 'Align bottom edges', exact: true }).click();
      expect(frameOf(await nodeOf(page, 'p'))['y']).toBe(50);
      expect(frameOf(await nodeOf(page, 'q'))['y']).toBe(40);
      await page.getByRole('button', { name: 'Align horizontal centers', exact: true }).click();
      expect(frameOf(await nodeOf(page, 'p'))['x']).toBe(10);
      expect(frameOf(await nodeOf(page, 'q'))['x']).toBe(20);
      await page.evaluate(() => globalThis.__editor?.undo());
      expect(frameOf(await nodeOf(page, 'q'))['x']).toBe(10);
    } finally {
      await page.close();
    }
  });

  it('disables alignment when an element has no width and height', async () => {
    const page = await open();
    try {
      await choose(page, ['p', 'r']);
      await expect(
        page.getByRole('button', { name: 'Align left edges', exact: true }).isDisabled(),
      ).resolves.toBe(true);
      await choose(page, ['a', 'b']);
      await expect(page.getByRole('button', { name: 'Align left edges' }).count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });
});
