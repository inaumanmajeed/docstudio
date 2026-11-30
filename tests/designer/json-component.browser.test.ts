import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

const COMPONENT = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'header',
      type: 'stack',
      children: [
        { id: 'title', type: 'text', content: [{ path: '$props.title' }] },
        { id: 'extra', type: 'slot', slot: 'extra' },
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

describe('JSON tab in component authoring mode', () => {
  it('accepts props and slots', async () => {
    const page = await openDesigner(browser, {
      template: { schemaVersion: '1.0.0', body: [] },
      data: {},
      mode: 'component',
    });
    try {
      await page.getByRole('tab', { name: 'JSON' }).click();
      await page.locator('textarea[aria-label="JSON"]').fill(JSON.stringify(COMPONENT));
      await page.getByRole('button', { name: 'Apply', exact: true }).click();
      await page.waitForFunction(
        () => globalThis.__editor?.getState().index.entries.has('extra') === true,
      );
      await expect(page.getByRole('alert').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('still refuses props and slots in template mode', async () => {
    const page = await openDesigner(browser, {
      template: { schemaVersion: '1.0.0', body: [] },
      data: {},
    });
    try {
      await page.getByRole('tab', { name: 'JSON' }).click();
      await page.locator('textarea[aria-label="JSON"]').fill(JSON.stringify(COMPONENT));
      await page.getByRole('button', { name: 'Apply', exact: true }).click();
      await expect(page.getByRole('alert').textContent()).resolves.toContain('SCOPE_VIOLATION');
    } finally {
      await page.close();
    }
  });
});
