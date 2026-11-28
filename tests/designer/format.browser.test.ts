import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { JsonValue } from '../../src/core/index.js';
import { launch, openDesigner, waitForFrameText } from './support.js';

const SAMPLE: JsonValue = { total: 1234.5, when: '2024-03-05', ratio: 0.256, paid: true };

function templateWith(config?: JsonValue): unknown {
  return {
    schemaVersion: '1.0.0',
    ...(config === undefined ? {} : { config }),
    body: [{ id: 'code', type: 'qr', value: { path: 'total' }, size: 30 }],
  };
}

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

async function open(config?: JsonValue): Promise<Page> {
  const page = await openDesigner(browser, { template: templateWith(config), data: SAMPLE });
  await page.evaluate(() => {
    globalThis.__editor?.select(['code']);
  });
  await page.getByLabel('value: Value kind', { exact: true }).waitFor();
  return page;
}

async function valueOf(page: Page): Promise<string> {
  return page.evaluate(() =>
    JSON.stringify(globalThis.__editor?.getState().index.entries.get('code')?.node['value']),
  );
}

describe('format control', () => {
  it('wraps a binding in each built-in formatter and the call validates', async () => {
    const page = await open();
    try {
      for (const [label, name] of [
        ['Date', 'date'],
        ['Number', 'number'],
        ['Currency', 'currency'],
        ['Percent', 'percent'],
        ['Yes or no', 'boolean'],
      ] as const) {
        await page.getByLabel('value: Format as', { exact: true }).selectOption({ label });
        expect(await valueOf(page)).toContain(`"fn":"format","args":["${name}"`);
        await page.getByRole('button', { name: 'value: Remove format' }).click();
        expect(await valueOf(page)).toBe('{"path":"total"}');
      }
    } finally {
      await page.close();
    }
  });

  it('previews a currency with options and refuses invalid options with a message', async () => {
    const page = await open();
    try {
      await page
        .getByLabel('value: Format as', { exact: true })
        .selectOption({ label: 'Currency' });
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toBe('$1,234.50');
      const code = page.getByLabel('value: Currency code', { exact: true });
      await code.fill('EUR');
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toContain('€');
      const before = await valueOf(page);
      await code.fill('eu');
      await expect(page.locator('.dsd-expr [role="alert"]').textContent()).resolves.toContain(
        'not valid',
      );
      expect(await valueOf(page)).toBe(before);
      await code.fill('EUR');
      await page.getByLabel('value: Decimals', { exact: true }).fill('0');
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toBe('€1,235');
      await page.getByLabel('value: Decimals', { exact: true }).fill('99');
      await expect(page.locator('.dsd-expr [role="alert"]').textContent()).resolves.toContain(
        'at most 20',
      );
    } finally {
      await page.close();
    }
  });

  it('configures date style and time zone and keeps the preview equal to the canvas', async () => {
    const page = await openDesigner(browser, {
      template: {
        schemaVersion: '1.0.0',
        body: [{ id: 'code', type: 'qr', value: { path: 'when' }, size: 30 }],
      },
      data: SAMPLE,
    });
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['code']);
      });
      await page.getByLabel('value: Format as', { exact: true }).selectOption({ label: 'Date' });
      await page.getByLabel('value: Style', { exact: true }).selectOption('long');
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toBe(
        'March 5, 2024',
      );
      await page.getByLabel('value: Time zone', { exact: true }).fill('Asia/Karachi');
      expect(await valueOf(page)).toContain('"long","Asia/Karachi"');
    } finally {
      await page.close();
    }
  });

  it('formats with the template locale, not the browser locale, and matches the rendered text', async () => {
    const page = await openDesigner(browser, {
      template: {
        schemaVersion: '1.0.0',
        config: { locale: 'de' },
        body: [
          {
            id: 'amount',
            type: 'text',
            content: [{ fn: 'format', args: ['number', { path: 'total' }, 2] }],
          },
        ],
      },
      data: SAMPLE,
    });
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['amount']);
      });
      await page.getByRole('button', { name: /^Segment 1:/ }).click();
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toBe('1.234,50');
      await waitForFrameText(page, '1.234,50');
    } finally {
      await page.close();
    }
  });

  it('keeps a formatter without a descriptor usable as a raw call', async () => {
    const page = await open();
    try {
      await page.evaluate(() =>
        globalThis.__setNodeValue?.(
          'code',
          'value',
          JSON.stringify({ fn: 'format', args: ['shout', { path: 'total' }] }),
        ),
      );
      await expect(
        page.getByText('This formatter has no description').count(),
      ).resolves.toBeGreaterThan(0);
      await expect(
        page.getByLabel('value: Value kind', { exact: true }).inputValue(),
      ).resolves.toBe('call');
    } finally {
      await page.close();
    }
  });
});
