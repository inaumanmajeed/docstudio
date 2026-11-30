import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner, type OpenOptions } from './support.js';

const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [{ id: 'greeting', type: 'text', content: ['Hello ', { path: 'name' }] }],
};
const BROKEN = {
  schemaVersion: '1.0.0',
  imports: [{ alias: 'ghost', ref: 'missing@1.0.0' }],
  body: [{ id: 'ghost-1', type: 'component', ref: 'missing@1.0.0', props: {} }],
};

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

const PRINT_STUB =
  'window.__prints = []; window.print = function () { if (window === window.top) return; window.top.__prints.push(document.documentElement.outerHTML); window.dispatchEvent(new Event("afterprint")); };';

async function open(
  options: Partial<OpenOptions> = {},
  template: unknown = TEMPLATE,
): Promise<Page> {
  const page = await openDesigner(browser, {
    template,
    data: { name: 'Ada' },
    collapsedAccordions: true,
    ...options,
  });
  return page;
}

async function openWithPrintStub(
  options: Partial<OpenOptions> = {},
  template: unknown = TEMPLATE,
): Promise<Page> {
  return open({ ...options, initScript: PRINT_STUB }, template);
}

function labels(page: Page): Promise<string[]> {
  return page.locator('.dsd-actions button').allTextContents();
}

describe('built-in actions', () => {
  it('adds nothing to the toolbar unless actions are requested', async () => {
    const page = await open();
    try {
      await expect(page.locator('.dsd-actions').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('shows View and Print for an empty actions object and Submit only with a callback', async () => {
    const view = await open({ actions: {} });
    try {
      await expect(labels(view)).resolves.toEqual(['View', 'Print']);
    } finally {
      await view.close();
    }
    const submit = await open({ handlers: { submit: 'ok' } });
    try {
      await expect(labels(submit)).resolves.toEqual(['View', 'Print', 'Submit']);
    } finally {
      await submit.close();
    }
  });

  it('lets each action be disabled and relabeled', async () => {
    const page = await open({
      actions: { view: false, print: { label: 'Print report' }, submit: { label: 'Save' } },
      handlers: { submit: 'ok' },
    });
    try {
      await expect(labels(page)).resolves.toEqual(['Print report', 'Save']);
    } finally {
      await page.close();
    }
  });

  it('offers only Submit while authoring a component', async () => {
    const page = await open({
      mode: 'component',
      handlers: { submit: 'ok' },
      template: { schemaVersion: '1.0.0', body: [] },
    });
    try {
      await expect(labels(page)).resolves.toEqual(['Submit']);
    } finally {
      await page.close();
    }
  });
});

describe('Submit', () => {
  it('calls back with only the template and the data, using the latest edits', async () => {
    const page = await open({ handlers: { submit: 'ok' } });
    try {
      await page.evaluate(() => {
        globalThis.__editor?.execute({
          kind: 'insertType',
          container: { kind: 'body' },
          type: 'divider',
        });
      });
      await page.getByRole('tab', { name: 'Data' }).click();
      await page.locator('textarea[aria-label="Sample data"]').fill('{"name":"Grace"}');
      await page.getByRole('button', { name: 'Apply', exact: true }).click();
      await page.getByRole('button', { name: 'Submit', exact: true }).click();
      await page.waitForFunction(() => (globalThis.__submitted?.length ?? 0) === 1);
      const sent = await page.evaluate(() => globalThis.__submitted?.[0]);
      expect(Object.keys(sent ?? {}).sort()).toEqual(['data', 'template']);
      expect(sent?.data).toEqual({ name: 'Grace' });
      expect(JSON.stringify(sent?.template)).toContain('divider');
    } finally {
      await page.close();
    }
  });

  it('marks the template saved after a successful submit and keeps it unsaved after a failure', async () => {
    const good = await open({ handlers: { submit: 'ok' } });
    try {
      await good.evaluate(() => {
        globalThis.__editor?.execute({
          kind: 'insertType',
          container: { kind: 'body' },
          type: 'divider',
        });
      });
      await expect(good.locator('.dsd-status').getAttribute('data-state')).resolves.toBe('unsaved');
      await good.getByRole('button', { name: 'Submit', exact: true }).click();
      await good.waitForFunction(
        () => document.querySelector('.dsd-status')?.getAttribute('data-state') === 'saved',
      );
    } finally {
      await good.close();
    }
    const bad = await open({ handlers: { submit: 'fail' } });
    try {
      await bad.evaluate(() => {
        globalThis.__editor?.execute({
          kind: 'insertType',
          container: { kind: 'body' },
          type: 'divider',
        });
      });
      await bad.getByRole('button', { name: 'Submit', exact: true }).click();
      await bad.waitForFunction(() => (globalThis.__submitted?.length ?? 0) === 1);
      await bad.waitForTimeout(200);
      await expect(bad.locator('.dsd-status').getAttribute('data-state')).resolves.toBe('unsaved');
      await expect(
        bad.getByRole('button', { name: 'Submit', exact: true }).isDisabled(),
      ).resolves.toBe(false);
    } finally {
      await bad.close();
    }
  });

  it('disables Submit while an asynchronous submit is pending', async () => {
    const page = await open({ handlers: { submit: 'slow' } });
    try {
      const button = page.getByRole('button', { name: 'Submit', exact: true });
      await button.click();
      await expect(button.isDisabled()).resolves.toBe(true);
      await button.click({ force: true }).catch(() => undefined);
      await page.waitForFunction(
        () => !document.querySelector<HTMLButtonElement>('[data-action="submit"]')?.disabled,
      );
      await expect(page.evaluate(() => globalThis.__submitted?.length)).resolves.toBe(1);
    } finally {
      await page.close();
    }
  });
});

describe('View', () => {
  it('opens a modal with the rendered document only and closes it', async () => {
    const page = await open({ actions: {} });
    try {
      await page.getByRole('button', { name: 'View', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Document preview' });
      await dialog.waitFor();
      const frame = dialog.frameLocator('iframe');
      await frame.locator('[data-ds-id="greeting"]').waitFor();
      await expect(frame.locator('body').textContent()).resolves.toContain('Ada');
      await expect(frame.locator('.dsd-root').count()).resolves.toBe(0);
      await expect(
        dialog.getByRole('button', { name: 'Close', exact: true }).count(),
      ).resolves.toBe(1);
      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(dialog.count()).resolves.toBe(0);
      await page.getByRole('button', { name: 'View', exact: true }).click();
      await page.getByRole('dialog').waitFor();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('reflects the latest template edits and data', async () => {
    const page = await open({ actions: {} });
    try {
      await page.evaluate(() => {
        globalThis.__editor?.execute({
          kind: 'set',
          target: { kind: 'node', id: 'greeting' },
          path: ['content'],
          value: ['Dear ', { path: 'name' }],
        });
      });
      await page.getByRole('tab', { name: 'Data' }).click();
      await page.locator('textarea[aria-label="Sample data"]').fill('{"name":"Grace"}');
      await page.getByRole('button', { name: 'Apply', exact: true }).click();
      await page.getByRole('button', { name: 'View', exact: true }).click();
      const frame = page.getByRole('dialog').frameLocator('iframe');
      await frame.locator('[data-ds-id="greeting"]').waitFor();
      await expect(frame.locator('body').textContent()).resolves.toContain('Dear Grace');
    } finally {
      await page.close();
    }
  });

  it('shows the render errors instead of a document when the template cannot compile', async () => {
    const page = await open({ actions: {} }, BROKEN);
    try {
      await page.getByRole('button', { name: 'View', exact: true }).click();
      const errors = page.getByTestId('preview-errors');
      await errors.waitFor();
      await expect(errors.textContent()).resolves.toContain('The document cannot be rendered');
    } finally {
      await page.close();
    }
  });

  it('uses the consumer callback instead of the modal when onView is provided', async () => {
    const page = await open({ actions: {}, handlers: { view: true } });
    try {
      await page.getByRole('button', { name: 'View', exact: true }).click();
      await page.waitForFunction(() => (globalThis.__viewed?.length ?? 0) === 1);
      await expect(page.getByRole('dialog').count()).resolves.toBe(0);
      const payload = await page.evaluate(() => globalThis.__viewed?.[0]);
      expect(Object.keys(payload ?? {}).sort()).toEqual(['data', 'template']);
    } finally {
      await page.close();
    }
  });
});

describe('Print', () => {
  it('prints only the rendered document and removes the temporary frame', async () => {
    const page = await openWithPrintStub({ actions: {} });
    try {
      await page.getByRole('button', { name: 'Print', exact: true }).click();
      await page.waitForFunction(() => (globalThis.__prints ?? []).length === 1);
      const html = await page.evaluate(() => (globalThis.__prints ?? [])[0] ?? '');
      expect(html).toContain('@page');
      expect(html).toContain('Ada');
      expect(html).not.toContain('dsd-root');
      expect(html).not.toContain('Print</button>');
      await page.waitForFunction(
        () => document.querySelectorAll('iframe[title="Print document"]').length === 0,
      );
    } finally {
      await page.close();
    }
  });

  it('prints the latest template and data', async () => {
    const page = await openWithPrintStub({ actions: {} });
    try {
      await page.getByRole('tab', { name: 'Data' }).click();
      await page.locator('textarea[aria-label="Sample data"]').fill('{"name":"Grace"}');
      await page.getByRole('button', { name: 'Apply', exact: true }).click();
      await page.getByRole('button', { name: 'Print', exact: true }).click();
      await page.waitForFunction(() => (globalThis.__prints ?? []).length === 1);
      const html = await page.evaluate(() => (globalThis.__prints ?? [])[0] ?? '');
      expect(html).toContain('Grace');
    } finally {
      await page.close();
    }
  });

  it('shows the errors and does not print when the document cannot render', async () => {
    const page = await openWithPrintStub({ actions: {} }, BROKEN);
    try {
      await page.getByRole('button', { name: 'Print', exact: true }).click();
      await page.getByTestId('preview-errors').waitFor();
      await expect(page.evaluate(() => (globalThis.__prints ?? []).length)).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('uses the consumer callback instead of printing when onPrint is provided', async () => {
    const page = await openWithPrintStub({ actions: {}, handlers: { print: true } });
    try {
      await page.getByRole('button', { name: 'Print', exact: true }).click();
      await page.waitForFunction(() => (globalThis.__printRequested?.length ?? 0) === 1);
      await expect(page.evaluate(() => (globalThis.__prints ?? []).length)).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });
});
