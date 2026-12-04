import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner, waitForFrameText } from './support.js';

const BODY = [{ id: 'greeting', type: 'text', content: ['Migrated content'] }];

const CHAIN = [
  { from: '0.8.0', to: '0.9.0', add: { description: 'step one' } },
  { from: '0.9.0', to: '1.0.0', add: { name: 'Migrated' } },
];

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

async function open(version: string, migrations: readonly unknown[] = CHAIN): Promise<Page> {
  return openDesigner(browser, {
    template: { schemaVersion: version, body: BODY },
    data: {},
    migrations,
  });
}

async function documentOf(page: Page): Promise<string> {
  return page.evaluate(() => JSON.stringify(globalThis.__editor?.getState().document ?? null));
}

describe('opening an older template', () => {
  it('migrates with the host registry, shows the steps and keeps the template read only until accepted', async () => {
    const page = await open('0.8.0');
    try {
      const banner = page.getByTestId('migration-banner');
      await expect(banner.getAttribute('data-status')).resolves.toBe('migrated');
      await expect(page.getByTestId('migration-summary').textContent()).resolves.toBe(
        'Migrated from 0.8.0 to 1.1.0',
      );
      await expect(
        page.locator('[data-testid="migration-steps"] li').allTextContents(),
      ).resolves.toEqual(['0.8.0 → 0.9.0', '0.9.0 → 1.0.0', '1.0.0 → 1.1.0']);
      await expect(page.locator('[data-tool="text"]').isDisabled()).resolves.toBe(true);
      await waitForFrameText(page, 'Migrated content');
      expect(await documentOf(page)).toContain('"schemaVersion":"0.8.0"');
    } finally {
      await page.close();
    }
  });

  it('accepts the migrated template as one undoable step and brings the banner back on undo', async () => {
    const page = await open('0.8.0');
    try {
      const original = await documentOf(page);
      await page.getByRole('button', { name: 'Accept the migrated template', exact: true }).click();
      await expect(page.getByTestId('migration-banner').count()).resolves.toBe(0);
      const migrated = await documentOf(page);
      expect(migrated).toContain('"schemaVersion":"1.1.0"');
      expect(migrated).toContain('"name":"Migrated"');
      await expect(page.locator('[data-tool="text"]').isDisabled()).resolves.toBe(false);
      await page.locator('[data-tool="text"]').click();
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(migrated);
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(original);
      await expect(page.getByTestId('migration-banner').count()).resolves.toBe(1);
      await expect(page.locator('[data-tool="text"]').isDisabled()).resolves.toBe(true);
    } finally {
      await page.close();
    }
  });

  it('keeps the original read only when the author chooses to', async () => {
    const page = await open('0.9.0');
    try {
      const original = await documentOf(page);
      await page
        .getByRole('button', { name: 'Keep the original (read only)', exact: true })
        .click();
      await expect(page.getByTestId('migration-banner').textContent()).resolves.toContain(
        'Keeping the original, read only',
      );
      await expect(
        page
          .getByRole('button', { name: 'Keep the original (read only)', exact: true })
          .isDisabled(),
      ).resolves.toBe(true);
      await expect(page.locator('[data-tool="text"]').isDisabled()).resolves.toBe(true);
      expect(await documentOf(page)).toBe(original);
    } finally {
      await page.close();
    }
  });
});

describe('templates that cannot be migrated', () => {
  it('reports a gap in the chain and opens the original read only without crashing', async () => {
    const page = await open('0.5.0');
    try {
      await expect(page.getByTestId('migration-banner').getAttribute('data-status')).resolves.toBe(
        'failed',
      );
      await expect(page.getByTestId('migration-diagnostics').textContent()).resolves.toContain(
        'MIGRATION_GAP',
      );
      await expect(
        page.getByRole('button', { name: 'Accept the migrated template', exact: true }).count(),
      ).resolves.toBe(0);
      await expect(page.locator('[data-tool="text"]').isDisabled()).resolves.toBe(true);
      await expect(page.getByTestId('designer').count()).resolves.toBe(1);
    } finally {
      await page.close();
    }
  });

  it('reports a template from a newer major version', async () => {
    const page = await open('2.0.0');
    try {
      await expect(page.getByTestId('migration-diagnostics').textContent()).resolves.toContain(
        'UNSUPPORTED_VERSION',
      );
      await expect(
        page.getByRole('button', { name: 'Accept the migrated template', exact: true }).count(),
      ).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('reports a migration that throws without showing its message', async () => {
    const page = await open('0.9.0', [{ from: '0.9.0', to: '1.0.0', add: {}, throws: true }]);
    try {
      const text = await page.getByTestId('migration-diagnostics').textContent();
      expect(text).toContain('MIGRATION_FAILED');
      expect(text).not.toContain('migration failed');
      await expect(page.getByTestId('migration-banner').getAttribute('data-status')).resolves.toBe(
        'failed',
      );
    } finally {
      await page.close();
    }
  });

  it('shows no banner for a current template and stays editable', async () => {
    const page = await open('1.0.0');
    try {
      await expect(page.getByTestId('migration-banner').count()).resolves.toBe(0);
      await expect(page.locator('[data-tool="text"]').isDisabled()).resolves.toBe(false);
    } finally {
      await page.close();
    }
  });
});
