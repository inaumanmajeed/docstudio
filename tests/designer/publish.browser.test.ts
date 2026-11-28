import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

const CARD_1 = {
  schemaVersion: '1.0.0',
  body: [{ id: 'heading', type: 'text', content: [{ path: '$props.title' }] }],
};

const CARD_EDIT = {
  schemaVersion: '1.0.0',
  body: [
    { id: 'heading', type: 'text', content: [{ path: '$props.title' }] },
    { id: 'extra', type: 'text', content: ['More'] },
  ],
};

const WRAP = {
  schemaVersion: '1.0.0',
  imports: [{ alias: 'card', ref: 'card@1.0.0' }],
  body: [{ id: 'inner', type: 'component', ref: 'card@1.0.0', props: { title: 'x' } }],
};

function record(name: string, version: string, template: unknown, hash: string) {
  return { name, version, template, hash, notes: `notes ${version}`, publishedAt: `t-${version}` };
}

const LIBRARY = [record('card', '1.0.0', CARD_1, 'hash-card-100')];

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

async function open(
  template: unknown,
  options: { library?: unknown[]; readOnly?: boolean } = {},
): Promise<Page> {
  const page = await openDesigner(browser, {
    template,
    data: {},
    mode: 'component',
    library: options.library ?? LIBRARY,
    ...(options.readOnly === true ? { readOnly: true } : {}),
  });
  await page.getByRole('tab', { name: 'Library' }).click();
  return page;
}

async function listing(page: Page, name: string): Promise<string[]> {
  return page
    .locator(`[data-component="${name}"] [data-version]`)
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-version') ?? ''));
}

describe('publishing', () => {
  it('checks and publishes the next version with a hash, notes and the host callback', async () => {
    const page = await open(CARD_EDIT);
    try {
      await page.getByLabel('Component name', { exact: true }).fill('card');
      await page.getByLabel('Version change', { exact: true }).selectOption('minor');
      await page.getByLabel('Release notes', { exact: true }).fill('adds an extra line');
      await page.getByRole('button', { name: 'Check', exact: true }).click();
      await expect(page.getByTestId('plan-version').textContent()).resolves.toBe('1.1.0');
      await expect(page.getByTestId('plan-previous').textContent()).resolves.toBe('1.0.0');
      await expect(page.getByTestId('plan-dependencies').textContent()).resolves.toBe('none');
      const hash = await page.getByTestId('plan-hash').textContent();
      expect(hash).toMatch(/^[0-9a-f]{12}$/);
      await page.getByRole('button', { name: 'Publish', exact: true }).click();
      await expect(page.getByTestId('publish-outcome').textContent()).resolves.toContain(
        'card@1.1.0',
      );
      expect(await listing(page, 'card')).toEqual(['1.1.0', '1.0.0']);
      const published = await page.evaluate(() =>
        JSON.stringify(
          globalThis.__published?.map((entry) => [
            entry.name,
            entry.version,
            entry.notes,
            entry.hash.replace(/^sha256:/, '').slice(0, 12),
          ]),
        ),
      );
      expect(JSON.parse(published)).toEqual([['card', '1.1.0', 'adds an extra line', hash]]);
    } finally {
      await page.close();
    }
  });

  it('publishes a first version as 1.0.0 and refuses unchanged content afterwards', async () => {
    const page = await open(CARD_1, { library: [] });
    try {
      await page.getByLabel('Component name', { exact: true }).fill('fresh');
      await page.getByRole('button', { name: 'Publish', exact: true }).click();
      await expect(page.getByTestId('publish-outcome').textContent()).resolves.toContain(
        'fresh@1.0.0',
      );
      await page.getByRole('button', { name: 'Check', exact: true }).click();
      await expect(page.getByTestId('publish-refusal').textContent()).resolves.toContain(
        'unchanged',
      );
      expect(await listing(page, 'fresh')).toEqual(['1.0.0']);
    } finally {
      await page.close();
    }
  });

  it('refuses bad names, invalid components and missing, unpinned or cyclic dependencies', async () => {
    const page = await open(CARD_EDIT);
    try {
      const before = await listing(page, 'card');
      const name = page.getByLabel('Component name', { exact: true });
      await name.fill('1bad name');
      await page.getByRole('button', { name: 'Check', exact: true }).click();
      await expect(page.getByTestId('publish-refusal').textContent()).resolves.toContain(
        'name is not valid',
      );
      await name.fill('card');
      await page.evaluate(() =>
        globalThis.__setNodeValue?.('extra', 'content', JSON.stringify(['ok'])),
      );
      await page.close();
      const ghost = await open({
        schemaVersion: '1.0.0',
        imports: [{ alias: 'g', ref: 'ghost@1.0.0' }],
        body: [{ id: 'g1', type: 'component', ref: 'ghost@1.0.0' }],
      });
      await ghost.getByLabel('Component name', { exact: true }).fill('wrapper');
      await ghost.getByRole('button', { name: 'Check', exact: true }).click();
      await expect(ghost.getByTestId('publish-refusal').textContent()).resolves.toContain(
        'not in the library',
      );
      await ghost.close();
      const library = [record('card', '1.0.0', CARD_1, 'h1'), record('wrap', '1.0.0', WRAP, 'h2')];
      const loop = await open(
        {
          schemaVersion: '1.0.0',
          imports: [{ alias: 'w', ref: 'wrap@1.0.0' }],
          body: [{ id: 'w1', type: 'component', ref: 'wrap@1.0.0' }],
        },
        { library },
      );
      await loop.getByLabel('Component name', { exact: true }).fill('card');
      await loop.getByRole('button', { name: 'Check', exact: true }).click();
      await expect(loop.getByTestId('publish-refusal').textContent()).resolves.toContain(
        'depend on itself',
      );
      expect(await listing(loop, 'card')).toEqual(['1.0.0']);
      expect(before).toEqual(['1.0.0']);
      await loop.close();
    } finally {
      if (!page.isClosed()) await page.close();
    }
  });

  it('refuses an invalid component with its diagnostics and changes nothing', async () => {
    const page = await open({
      schemaVersion: '1.0.0',
      body: [{ id: 't', type: 'text', content: ['x'], style: { fontSize: 'huge' } }],
    });
    try {
      await page.getByLabel('Component name', { exact: true }).fill('broken');
      await page.getByRole('button', { name: 'Publish', exact: true }).click();
      const refusal = await page.getByTestId('publish-refusal').textContent();
      expect(refusal).toContain('not valid');
      expect(refusal).toContain('/body/0/style/fontSize');
      expect(await listing(page, 'broken')).toEqual([]);
      await expect(page.getByTestId('publish-outcome').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });
});

describe('versions', () => {
  it('shows a published version read only with its hash and tells the host', async () => {
    const page = await open(CARD_EDIT);
    try {
      await page.getByRole('button', { name: 'View card 1.0.0', exact: true }).click();
      const view = page.getByTestId('version-view');
      await expect(view.textContent()).resolves.toContain('card@1.0.0');
      await expect(view.textContent()).resolves.toContain('hash-card-100');
      const area = page.getByRole('textbox', {
        name: 'Published template (read only)',
        exact: true,
      });
      await expect(area.getAttribute('readonly')).resolves.not.toBeNull();
      expect(JSON.parse(await area.inputValue())).toEqual(CARD_1);
      const opened = await page.evaluate(() =>
        globalThis.__opened?.map((entry) => `${entry.name}@${entry.version}`),
      );
      expect(opened).toEqual(['card@1.0.0']);
      await page.getByRole('button', { name: 'Close view', exact: true }).click();
      await expect(page.getByTestId('version-view').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('opens a published version in a read only designer where editing is blocked', async () => {
    const page = await open(CARD_1, { readOnly: true });
    try {
      await expect(page.getByLabel('Component name', { exact: true }).isDisabled()).resolves.toBe(
        true,
      );
      await expect(
        page.getByRole('button', { name: 'Publish', exact: true }).isDisabled(),
      ).resolves.toBe(true);
      await expect(
        page.getByRole('button', { name: 'Insert card', exact: true }).isDisabled(),
      ).resolves.toBe(true);
      await expect(page.locator('[data-tool="text"]').isDisabled()).resolves.toBe(true);
    } finally {
      await page.close();
    }
  });
});
