import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner, waitForFrameText, pick } from './support.js';

const CARD_1 = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'box',
      type: 'stack',
      children: [
        { id: 'heading', type: 'text', content: [{ path: '$props.title' }] },
        { id: 'main', type: 'slot', slot: 'main' },
      ],
    },
  ],
};

const CARD_11 = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'box',
      type: 'stack',
      children: [
        { id: 'heading', type: 'text', content: [{ path: '$props.title' }] },
        { id: 'note', type: 'text', content: ['Version 1.1 note'] },
        { id: 'main', type: 'slot', slot: 'main' },
      ],
    },
  ],
};

const LIBRARY = [
  {
    name: 'card',
    version: '1.0.0',
    template: CARD_1,
    hash: 'h100',
    notes: 'first',
    publishedAt: 't1',
  },
  {
    name: 'card',
    version: '1.1.0',
    template: CARD_11,
    hash: 'h110',
    notes: 'adds a note',
    publishedAt: 't2',
  },
  {
    name: 'badge',
    version: '1.0.0',
    template: { schemaVersion: '1.0.0', body: [{ id: 'b', type: 'text', content: ['Badge'] }] },
    hash: 'hb',
    notes: '',
    publishedAt: 't3',
  },
];

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

async function open(): Promise<Page> {
  const page = await openDesigner(browser, {
    template: { schemaVersion: '1.0.0', body: [] },
    data: {},
    library: LIBRARY,
  });
  await page.getByRole('tab', { name: 'Library' }).click();
  return page;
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

describe('library panel', () => {
  it('lists components with versions, defaults to the latest and filters by search', async () => {
    const page = await open();
    try {
      const names = await page.locator('[data-component] strong').allTextContents();
      expect(names).toEqual(['badge', 'card']);
      await expect(
        page.getByLabel('card Version', { exact: true }).getAttribute('data-value'),
      ).resolves.toBe('1.1.0');
      await page.getByRole('combobox', { name: 'card Version', exact: true }).click();
      const options = await page.locator('[role="listbox"] [role="option"]').allTextContents();
      await page.keyboard.press('Escape');
      expect(options).toEqual(['1.1.0', '1.0.0']);
      await page.getByLabel('Search components', { exact: true }).fill('zzz');
      await expect(page.getByText('No components in the library').count()).resolves.toBe(1);
      await page.getByLabel('Search components', { exact: true }).fill('CAR');
      expect(await page.locator('[data-component]').count()).toBe(1);
    } finally {
      await page.close();
    }
  });
});

describe('component instances', () => {
  it('inserts a pinned instance with its import in one undo step and previews it', async () => {
    const page = await open();
    try {
      const before = await documentOf(page);
      await page.getByRole('button', { name: 'Insert card', exact: true }).click();
      const doc = await documentOf(page);
      expect(doc).toContain('"imports":[{"alias":"card","ref":"card@1.1.0"}]');
      expect((await nodeOf(page, 'card-1'))['ref']).toBe('card@1.1.0');
      expect((await nodeOf(page, 'card-1'))['props']).toEqual({ title: '' });
      await waitForFrameText(page, 'Version 1.1 note');
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('pins the chosen older version and keeps a single import when inserted twice', async () => {
    const page = await open();
    try {
      await pick(page, 'card Version', '1.0.0');
      await page.getByRole('button', { name: 'Insert card', exact: true }).click();
      await page.getByRole('button', { name: 'Insert card', exact: true }).click();
      expect((await nodeOf(page, 'card-1'))['ref']).toBe('card@1.0.0');
      expect((await nodeOf(page, 'card-2'))['ref']).toBe('card@1.0.0');
      const doc = await documentOf(page);
      expect(doc.match(/"alias":"card"/g)?.length).toBe(1);
      await expect(page.getByTestId('instance-ref').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('edits properties with the expression editor and the canvas follows', async () => {
    const page = await open();
    try {
      await page.getByRole('button', { name: 'Insert card', exact: true }).click();
      await page.getByRole('tab', { name: 'Inspector' }).click();
      await expect(page.getByTestId('instance-ref').textContent()).resolves.toContain('card@1.1.0');
      await page
        .getByRole('textbox', { name: 'Properties title: Text', exact: true })
        .fill('Hello props');
      expect((await nodeOf(page, 'card-1'))['props']).toEqual({ title: 'Hello props' });
      await waitForFrameText(page, 'Hello props');
      await page.getByRole('button', { name: 'Remove property title', exact: true }).click();
      expect((await nodeOf(page, 'card-1'))['props']).toEqual({});
      await pick(page, 'Add property: Used properties', 'title');
      expect((await nodeOf(page, 'card-1'))['props']).toEqual({ title: '' });
    } finally {
      await page.close();
    }
  });

  it('refuses invalid or prototype property names', async () => {
    const page = await open();
    try {
      await page.getByRole('button', { name: 'Insert card', exact: true }).click();
      await page.getByRole('tab', { name: 'Inspector' }).click();
      const before = await documentOf(page);
      for (const name of ['__proto__', 'constructor', '1bad', 'has space']) {
        await page.getByLabel('Property name', { exact: true }).fill(name);
        await page.getByRole('button', { name: 'Add property', exact: true }).click();
        await expect(
          page.locator('[data-testid="instance-tools"] [role="alert"]').count(),
        ).resolves.toBe(1);
        expect(await documentOf(page)).toBe(before);
      }
    } finally {
      await page.close();
    }
  });

  it('shows each declared slot as its own region and accepts drops into it', async () => {
    const page = await open();
    try {
      await page.getByRole('button', { name: 'Insert card', exact: true }).click();
      const region = page.locator('[data-layer="card-1::slot:main"]');
      await expect(region.textContent()).resolves.toContain('Slot: main');
      const before = await documentOf(page);
      const tool = page.locator('[data-tool="text"]');
      const a = await tool.boundingBox();
      const b = await region.boundingBox();
      if (a === null || b === null) throw new Error('no boxes');
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
      await page.mouse.up();
      const slots = (await nodeOf(page, 'card-1'))['slots'];
      expect(JSON.stringify(slots)).toContain('"main":[{');
      expect(JSON.stringify(slots)).toContain('"id":"text-1"');
      await waitForFrameText(page, 'Text');
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });
});
