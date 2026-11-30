import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

const BADGE = {
  schemaVersion: '1.0.0',
  body: [{ id: 'b', type: 'text', content: ['Badge'] }],
};
const LIBRARY = [
  {
    name: 'badge',
    version: '1.0.0',
    template: BADGE,
    hash: 'hb',
    notes: '',
    publishedAt: '2026-11-30T10:00:00Z',
  },
];
const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [{ id: 'intro', type: 'text', content: ['Intro'] }],
};

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

async function open(): Promise<Page> {
  const page = await openDesigner(browser, {
    template: TEMPLATE,
    data: {},
    library: LIBRARY,
    collapsedAccordions: true,
  });
  await page.locator('.dsd-layers > .dsd-group > .dsd-group-head').click();
  return page;
}

async function placement(
  page: Page,
): Promise<{ header: string[]; body: string[]; footer: string[] }> {
  const text = await page.evaluate(() =>
    JSON.stringify(globalThis.__editor?.getState().document ?? null),
  );
  const document: unknown = JSON.parse(text);
  const ids = (list: unknown): string[] =>
    Array.isArray(list)
      ? list.flatMap((node: unknown) =>
          typeof node === 'object' && node !== null && typeof Reflect.get(node, 'id') === 'string'
            ? [String(Reflect.get(node, 'id'))]
            : [],
        )
      : [];
  const at = (value: unknown, ...keys: string[]): unknown => {
    let current = value;
    for (const key of keys) {
      if (typeof current !== 'object' || current === null) return undefined;
      current = Reflect.get(current, key);
    }
    return current;
  };
  return {
    header: ids(at(document, 'page', 'header', 'children')),
    body: ids(at(document, 'body')),
    footer: ids(at(document, 'page', 'footer', 'children')),
  };
}

async function insertInto(
  page: Page,
  region: 'Header' | 'Footer' | 'Body' | undefined,
): Promise<void> {
  if (region !== undefined) {
    await page.getByRole('button', { name: region, exact: true }).click();
  }
  await page.getByRole('tab', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Insert badge', exact: true }).click();
}

describe('library Insert follows the chosen region', () => {
  it('inserts into the header', async () => {
    const page = await open();
    try {
      await insertInto(page, 'Header');
      const where = await placement(page);
      expect(where.header).toEqual(['badge-1']);
      expect(where.body).toEqual(['intro']);
      expect(where.footer).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('inserts into the footer', async () => {
    const page = await open();
    try {
      await insertInto(page, 'Footer');
      const where = await placement(page);
      expect(where.footer).toEqual(['badge-1']);
      expect(where.header).toEqual([]);
      expect(where.body).toEqual(['intro']);
    } finally {
      await page.close();
    }
  });

  it('inserts into the body, both by default and after choosing Body', async () => {
    const byDefault = await open();
    try {
      await insertInto(byDefault, undefined);
      expect((await placement(byDefault)).body).toEqual(['intro', 'badge-1']);
    } finally {
      await byDefault.close();
    }
    const chosen = await open();
    try {
      await insertInto(chosen, 'Body');
      const where = await placement(chosen);
      expect(where.body).toEqual(['intro', 'badge-1']);
      expect(where.header).toEqual([]);
      expect(where.footer).toEqual([]);
    } finally {
      await chosen.close();
    }
  });

  it('inserts next to the selected element instead of the region once something is selected', async () => {
    const page = await open();
    try {
      await page.getByRole('button', { name: 'Footer', exact: true }).click();
      await page.locator('[data-layer="intro"]').click();
      await page.getByRole('tab', { name: 'Library' }).click();
      await page.getByRole('button', { name: 'Insert badge', exact: true }).click();
      const where = await placement(page);
      expect(where.body).toEqual(['intro', 'badge-1']);
      expect(where.footer).toEqual([]);
    } finally {
      await page.close();
    }
  });
});
