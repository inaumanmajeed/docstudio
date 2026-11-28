import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner, waitForFrameText } from './support.js';

function card(extra: unknown[], slot: string): unknown {
  return {
    schemaVersion: '1.0.0',
    body: [
      { id: 'heading', type: 'text', content: [{ path: '$props.title' }] },
      ...extra,
      { id: 'slot', type: 'slot', slot },
    ],
  };
}

function record(name: string, version: string, template: unknown) {
  return {
    name,
    version,
    template,
    hash: `hash-${name}-${version}`,
    notes: '',
    publishedAt: `t-${version}`,
  };
}

const LIBRARY = [
  record('card', '1.0.0', card([], 'main')),
  record('card', '1.1.0', card([{ id: 'n', type: 'text', content: ['Version 1.1 note'] }], 'main')),
  record('card', '2.0.0', card([], 'body')),
  record('badge', '1.0.0', {
    schemaVersion: '1.0.0',
    body: [{ id: 'b', type: 'text', content: ['Badge'] }],
  }),
  record('wrap', '1.0.0', {
    schemaVersion: '1.0.0',
    imports: [{ alias: 'c', ref: 'card@1.0.0' }],
    body: [{ id: 'w', type: 'component', ref: 'card@1.0.0', props: { title: 'w' } }],
  }),
];

const DOCUMENT = {
  schemaVersion: '1.0.0',
  imports: [
    { alias: 'card', ref: 'card@1.0.0' },
    { alias: 'badge', ref: 'badge@1.0.0' },
  ],
  body: [
    {
      id: 'inst',
      type: 'component',
      ref: 'card@1.0.0',
      props: { title: 'Hi' },
      slots: { main: [{ id: 'inside', type: 'text', content: ['in slot'] }] },
    },
    { id: 'second', type: 'component', ref: 'card@1.0.0', props: { title: 'Two' } },
    { id: 'tag', type: 'component', ref: 'badge@1.0.0' },
  ],
};

const CATALOG = [
  {
    id: 'tpl-a',
    kind: 'template',
    template: { schemaVersion: '1.0.0', body: [{ id: 'x', type: 'component', ref: 'wrap@1.0.0' }] },
  },
  {
    id: 'tpl-b',
    kind: 'template',
    template: { schemaVersion: '1.0.0', body: [{ id: 'y', type: 'component', ref: 'card@1.0.0' }] },
  },
  { id: 'tpl-c', kind: 'template', template: { schemaVersion: '1.0.0', body: [] } },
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
    template: DOCUMENT,
    data: {},
    library: LIBRARY,
    catalog: CATALOG,
  });
  await page.getByRole('tab', { name: 'Library' }).click();
  return page;
}

async function documentOf(page: Page): Promise<string> {
  return page.evaluate(() => JSON.stringify(globalThis.__editor?.getState().document ?? null));
}

async function refs(page: Page): Promise<string[]> {
  const text = await documentOf(page);
  return [...new Set([...text.matchAll(/"ref":"([^"]+)"/g)].map((match) => match[1] ?? ''))].sort();
}

describe('pinned components', () => {
  it('shows each pin with its status', async () => {
    const page = await open();
    try {
      await expect(
        page.locator('[data-pin="card@1.0.0"] [data-testid="pin-status"]').textContent(),
      ).resolves.toContain('Newer version available: 2.0.0');
      await expect(
        page.locator('[data-pin="badge@1.0.0"] [data-testid="pin-status"]').textContent(),
      ).resolves.toBe('Up to date');
      await expect(page.locator('[data-pin="badge@1.0.0"] select').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('previews the impact of a major upgrade before changing anything', async () => {
    const page = await open();
    try {
      const before = await documentOf(page);
      await page.getByLabel('card Target version', { exact: true }).selectOption('2.0.0');
      await page.getByRole('button', { name: 'Preview impact card@1.0.0', exact: true }).click();
      await expect(page.getByTestId('impact-before').textContent()).resolves.toBe('0');
      await expect(page.getByTestId('impact-after').textContent()).resolves.not.toBe('0');
      await expect(page.getByTestId('impact-added').textContent()).resolves.toContain(
        'UNKNOWN_SLOT',
      );
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('upgrades a pin for every instance of that exact reference as one undoable step', async () => {
    const page = await open();
    try {
      const original = await documentOf(page);
      await page.getByLabel('card Target version', { exact: true }).selectOption('1.1.0');
      await page.getByRole('button', { name: 'Upgrade card@1.0.0', exact: true }).click();
      const upgraded = await refs(page);
      expect(upgraded).toEqual(['badge@1.0.0', 'card@1.1.0']);
      expect((await documentOf(page)).match(/card@1\.1\.0/g)?.length).toBeGreaterThan(0);
      await page.waitForFunction(() => document.querySelectorAll('[data-pin]').length > 0);
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(original);
    } finally {
      await page.close();
    }
  });

  it('moves every pin of a component and rolls back to an earlier version', async () => {
    const page = await open();
    try {
      const original = await documentOf(page);
      await page.getByLabel('card Target version', { exact: true }).selectOption('1.1.0');
      await page.getByRole('button', { name: 'Move all pins card', exact: true }).click();
      expect(await refs(page)).toEqual(['badge@1.0.0', 'card@1.1.0']);
      await waitForFrameText(page, 'Version 1.1 note');
      await page.getByLabel('card Target version', { exact: true }).selectOption('1.0.0');
      await page.getByRole('button', { name: 'Roll back card@1.1.0', exact: true }).click();
      expect(await refs(page)).toEqual(['badge@1.0.0', 'card@1.0.0']);
      expect(await documentOf(page)).toBe(original);
    } finally {
      await page.close();
    }
  });

  it('upgrades all pins to the latest version in one step', async () => {
    const page = await open();
    try {
      const original = await documentOf(page);
      await page.getByRole('button', { name: 'Upgrade all to latest', exact: true }).click();
      expect(await refs(page)).toEqual(['badge@1.0.0', 'card@2.0.0']);
      await expect(
        page.getByRole('button', { name: 'Upgrade all to latest', exact: true }).isDisabled(),
      ).resolves.toBe(true);
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(original);
    } finally {
      await page.close();
    }
  });
});

describe('dependents', () => {
  it('lists direct and transitive dependents of a version', async () => {
    const page = await open();
    try {
      await page.getByRole('button', { name: 'Used by card@1.0.0', exact: true }).click();
      const list = page.getByTestId('dependents');
      await expect(
        list.locator('[data-dependent="tpl-b"]').getAttribute('data-direct'),
      ).resolves.toBe('true');
      await expect(
        list.locator('[data-dependent="wrap@1.0.0"]').getAttribute('data-direct'),
      ).resolves.toBe('true');
      await expect(
        list.locator('[data-dependent="tpl-a"]').getAttribute('data-direct'),
      ).resolves.toBe('false');
      await expect(list.locator('[data-dependent="tpl-a"]').textContent()).resolves.toContain(
        'through wrap@1.0.0',
      );
      await expect(list.locator('[data-dependent="tpl-c"]').count()).resolves.toBe(0);
      await page.getByRole('button', { name: 'Used by card@2.0.0', exact: true }).click();
      await expect(page.getByTestId('dependents').textContent()).resolves.toContain(
        'Nothing uses this version',
      );
    } finally {
      await page.close();
    }
  });

  it('warns about the dependents of the previous version before a major publish', async () => {
    const page = await openDesigner(browser, {
      template: card([{ id: 'x', type: 'text', content: ['new'] }], 'main'),
      data: {},
      mode: 'component',
      library: LIBRARY.filter((entry) => entry.version !== '2.0.0' && entry.version !== '1.1.0'),
      catalog: CATALOG,
    });
    try {
      await page.getByRole('tab', { name: 'Library' }).click();
      await page.getByLabel('Component name', { exact: true }).fill('card');
      await page.getByLabel('Version change', { exact: true }).selectOption('major');
      await page.getByRole('button', { name: 'Check', exact: true }).click();
      await expect(page.getByTestId('plan-version').textContent()).resolves.toBe('2.0.0');
      await expect(page.getByTestId('plan-dependents').textContent()).resolves.toBe('3');
    } finally {
      await page.close();
    }
  });
});
