import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner, waitForFrameText } from './support.js';

const COMPONENT = {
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

const HOST = {
  schemaVersion: '1.0.0',
  body: [{ id: 't', type: 'text', content: ['Hello'] }],
};

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

async function openComponent(): Promise<Page> {
  return openDesigner(browser, {
    template: COMPONENT,
    data: {},
    mode: 'component',
    sampleProps: { title: 'Sample title' },
    library: [],
  });
}

async function tools(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[data-tool]')].flatMap((el) => {
      const type = el.getAttribute('data-tool');
      return type === null ? [] : [type];
    }),
  );
}

describe('component authoring mode', () => {
  it('offers the slot node in component mode only', async () => {
    const component = await openComponent();
    const host = await openDesigner(browser, { template: HOST, data: {} });
    try {
      expect(await tools(component)).toContain('slot');
      expect(await tools(host)).not.toContain('slot');
    } finally {
      await component.close();
      await host.close();
    }
  });

  it('previews the component with sample props and maps its elements back to nodes', async () => {
    const page = await openComponent();
    try {
      await waitForFrameText(page, 'Sample title');
      await page.evaluate(() => {
        globalThis.__editor?.select(['heading']);
      });
      await page.waitForSelector('[data-selected="heading"]');
      const delta = await page.evaluate(() => {
        const frame = document.querySelector('iframe');
        const element = frame?.contentDocument?.querySelector('[data-ds-id="preview:heading"]');
        const overlay = document.querySelector('[data-selected="heading"]');
        if (frame === null || element === null || element === undefined || overlay === null)
          return [999];
        const f = frame.getBoundingClientRect();
        const e = element.getBoundingClientRect();
        const o = overlay.getBoundingClientRect();
        return [
          Math.abs(f.left + e.left - o.left),
          Math.abs(f.top + e.top - o.top),
          Math.abs(e.width - o.width),
          Math.abs(e.height - o.height),
        ];
      });
      for (const d of delta) expect(d).toBeLessThanOrEqual(1);
      await page.evaluate(() => {
        globalThis.__editor?.select([]);
      });
      await page.frameLocator('iframe').locator('[data-ds-id="preview:heading"]').click();
      await expect
        .poll(() => page.evaluate(() => JSON.stringify(globalThis.__editor?.getState().selection)))
        .toBe('["heading"]');
    } finally {
      await page.close();
    }
  });

  it('suggests and previews props paths from the sample props', async () => {
    const page = await openComponent();
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['heading']);
      });
      await page.getByRole('button', { name: /^Segment 1:/ }).click();
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toBe(
        'Sample title',
      );
      const combo = page.getByRole('combobox', { name: 'Segment 1: Data path' });
      await combo.fill('$props');
      const offered = await page.locator('[role="option"] code').allTextContents();
      expect(offered).toContain('$props.title');
      await combo.fill('$props.titel');
      await combo.press('Enter');
      await expect(page.getByText('Not in the data schema').count()).resolves.toBeGreaterThan(0);
    } finally {
      await page.close();
    }
  });

  it('inserts a slot and renames it through the inspector', async () => {
    const page = await openComponent();
    try {
      await page.locator('[data-tool="slot"]').click();
      const node = await page.evaluate(() =>
        JSON.stringify(globalThis.__editor?.getState().index.entries.get('slot-1')?.node),
      );
      expect(node).toContain('"slot":"main"');
      await page.getByLabel('slot', { exact: true }).fill('footer');
      const renamed = await page.evaluate(() =>
        JSON.stringify(globalThis.__editor?.getState().index.entries.get('slot-1')?.node),
      );
      expect(renamed).toContain('"slot":"footer"');
      await expect(page.locator('.dsd-live').textContent()).resolves.toContain('Inserted');
    } finally {
      await page.close();
    }
  });
});

describe('template mode', () => {
  it('refuses slot nodes and props paths', async () => {
    const page = await openDesigner(browser, { template: HOST, data: {} });
    try {
      const before = await page.evaluate(() =>
        JSON.stringify(globalThis.__editor?.getState().document),
      );
      const slot = await page.evaluate(
        () =>
          globalThis.__editor?.execute({
            kind: 'insert',
            container: { kind: 'body' },
            node: { id: 's', type: 'slot', slot: 'x' },
          }).ok,
      );
      expect(slot).toBe(false);
      const props = await page.evaluate(() =>
        globalThis.__setNodeValue?.('t', 'content', JSON.stringify([{ path: '$props.x' }])),
      );
      expect(props).toBe(false);
      expect(
        await page.evaluate(() => JSON.stringify(globalThis.__editor?.getState().document)),
      ).toBe(before);
    } finally {
      await page.close();
    }
  });
});
