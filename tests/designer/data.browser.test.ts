import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'greeting',
      type: 'text',
      content: ['Hello ', { path: 'customer.name' }],
    },
    {
      id: 'typo',
      type: 'text',
      content: [{ path: 'custmer.name' }],
    },
    {
      id: 'orders',
      type: 'table',
      source: { path: 'orders' },
      columns: [{ id: 'id', header: 'Id', cell: { path: 'id' } }],
    },
  ],
};

function sample(rows: number): unknown {
  return {
    customer: { name: 'Ada' },
    orders: Array.from({ length: rows }, (_, i) => ({ id: i + 1 })),
  };
}

async function openData(page: Page): Promise<void> {
  await page.getByRole('tab', { name: 'Data' }).click();
}

async function frameText(page: Page): Promise<string> {
  return page.evaluate(
    () => document.querySelector('iframe')?.contentDocument?.body.textContent ?? '',
  );
}

describe('sample data panel', () => {
  it('shows the sample data, the inferred schema and the binding paths', async () => {
    const page = await openDesigner(browser, { template: TEMPLATE, data: sample(3) });
    try {
      await openData(page);
      const text = await page.locator('textarea[aria-label="Sample data"]').inputValue();
      expect(JSON.parse(text)).toEqual(sample(3));
      await expect(page.getByTestId('schema-source').textContent()).resolves.toBe(
        'Schema inferred from the sample',
      );
      const paths = await page.locator('.dsd-paths code').allTextContents();
      expect(paths).toContain('customer.name');
      expect(paths).toContain('orders[0].id');
    } finally {
      await page.close();
    }
  });

  it('applies new sample data without remounting the frame and tells the host', async () => {
    const page = await openDesigner(browser, { template: TEMPLATE, data: sample(3) });
    try {
      await openData(page);
      const frameBefore = await page.evaluate(() => {
        Reflect.set(globalThis, '__frame', document.querySelector('iframe'));
        return document.querySelector('iframe')?.srcdoc.length ?? 0;
      });
      expect(frameBefore).toBeGreaterThan(0);
      const next = { customer: { name: 'Grace' }, orders: [{ id: 9 }] };
      await page.locator('textarea[aria-label="Sample data"]').fill(JSON.stringify(next));
      await page.getByRole('button', { name: 'Apply' }).click();
      await page.waitForFunction(() =>
        document.querySelector('iframe')?.contentDocument?.body.textContent.includes('Grace'),
      );
      const outcome = await page.evaluate(() => ({
        same: document.querySelector('iframe') === Reflect.get(globalThis, '__frame'),
        frames: document.querySelectorAll('iframe').length,
        changes: JSON.stringify(globalThis.__sampleChanges),
      }));
      expect(outcome.same).toBe(true);
      expect(outcome.frames).toBe(1);
      expect(JSON.parse(outcome.changes)).toEqual([next]);
    } finally {
      await page.close();
    }
  });

  it('refuses invalid JSON and data beyond the limits and keeps the current sample', async () => {
    const page = await openDesigner(browser, { template: TEMPLATE, data: sample(2) });
    try {
      await openData(page);
      const area = page.locator('textarea[aria-label="Sample data"]');
      await area.fill('{ nope');
      await page.getByRole('button', { name: 'Apply' }).click();
      await expect(page.locator('[role="alert"]').first().textContent()).resolves.toContain(
        'The JSON is not valid',
      );
      const deep = `${'{"a":'.repeat(140)}1${'}'.repeat(140)}`;
      await area.fill(deep);
      await page.getByRole('button', { name: 'Apply' }).click();
      await expect(page.locator('[role="alert"]').first().textContent()).resolves.toContain(
        'The sample data is not valid',
      );
      expect(await page.evaluate(() => globalThis.__sampleChanges?.length ?? -1)).toBe(0);
      expect(await frameText(page)).toContain('Hello Ada');
    } finally {
      await page.close();
    }
  });

  it('uses a host schema when given and never changes the rendered output', async () => {
    const plain = await openDesigner(browser, { template: TEMPLATE, data: sample(3) });
    const supplied = await openDesigner(browser, {
      template: TEMPLATE,
      data: sample(3),
      dataSchema: {
        type: 'object',
        properties: {
          customer: { type: 'object', properties: { name: { type: 'string' } } },
          orders: {
            type: 'array',
            items: { type: 'object', properties: { id: { type: 'number' } } },
          },
        },
      },
    });
    try {
      await openData(supplied);
      await expect(supplied.getByTestId('schema-source').textContent()).resolves.toBe(
        'Schema supplied by the host',
      );
      const read = (page: Page): Promise<string> =>
        page.evaluate(() => document.querySelector('iframe')?.srcdoc ?? '');
      expect(await read(supplied)).toBe(await read(plain));
    } finally {
      await plain.close();
      await supplied.close();
    }
  });
});

describe('binding warnings', () => {
  it('shows an unknown binding at the right node in the problems panel and layers', async () => {
    const page = await openDesigner(browser, { template: TEMPLATE, data: sample(3) });
    try {
      await page.getByRole('tab', { name: /Problems/ }).click();
      const text = await page.locator('section[aria-label="Problems"]').textContent();
      expect(text).toContain('UNKNOWN_BINDING');
      expect(text).toContain('/body/1/content/0');
      expect(text).toContain('customer');
      const badge = await page.locator('[data-layer="typo"] .dsd-badge').textContent();
      expect(Number(badge)).toBeGreaterThan(0);
      await expect(page.locator('[data-layer="greeting"] .dsd-badge').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });
});

describe('missing data policy preview', () => {
  async function setPolicy(page: Page, value: string): Promise<void> {
    await page.evaluate((policy) => {
      globalThis.__editor?.execute({
        kind: 'set',
        target: { kind: 'template' },
        path: ['config', 'missingData'],
        value: policy,
      });
    }, value);
  }

  it('shows what missing, null and wrong type values display under each policy', async () => {
    const page = await openDesigner(browser, { template: TEMPLATE, data: sample(1) });
    try {
      await openData(page);
      await expect(page.getByTestId('missing-policy').textContent()).resolves.toBe('placeholder');
      await expect(page.getByTestId('missing-absent').textContent()).resolves.toBe('-');
      await expect(page.getByTestId('missing-present').textContent()).resolves.toBe('text');
      await setPolicy(page, 'blank');
      await expect(page.getByTestId('missing-policy').textContent()).resolves.toBe('blank');
      await expect(page.getByTestId('missing-absent').textContent()).resolves.toBe('(empty)');
      await setPolicy(page, 'warn');
      await expect(page.locator('tr', { hasText: 'missing key' }).textContent()).resolves.toContain(
        'MISSING_DATA',
      );
      await expect(page.locator('tr', { hasText: 'wrong type' }).textContent()).resolves.toContain(
        'WRONG_TYPE',
      );
    } finally {
      await page.close();
    }
  });
});

describe('canvas preview rows', () => {
  it('caps collections on the canvas, says so, and keeps the full sample for the panel', async () => {
    const page = await openDesigner(browser, { template: TEMPLATE, data: sample(120) });
    try {
      const banner = await page.getByTestId('canvas-truncated').textContent();
      expect(banner).toContain('orders (50 of 120)');
      const rows = await page.evaluate(
        () =>
          document.querySelector('iframe')?.contentDocument?.querySelectorAll('tbody tr').length,
      );
      expect(rows).toBe(50);
      await openData(page);
      const text = await page.locator('textarea[aria-label="Sample data"]').inputValue();
      expect(text).toContain('"id": 120');
    } finally {
      await page.close();
    }
  });

  it('honours the preview row setting and shows no banner for small samples', async () => {
    const small = await openDesigner(browser, { template: TEMPLATE, data: sample(8) });
    const custom = await openDesigner(browser, {
      template: TEMPLATE,
      data: sample(8),
      previewRows: 5,
    });
    try {
      await expect(small.getByTestId('canvas-truncated').count()).resolves.toBe(0);
      await expect(custom.getByTestId('canvas-truncated').textContent()).resolves.toContain(
        'orders (5 of 8)',
      );
    } finally {
      await small.close();
      await custom.close();
    }
  });
});
