import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { JsonValue } from '../../src/core/index.js';
import { launch, openDesigner, waitForFrameText } from './support.js';

const ROWS: JsonValue[] = [
  { name: 'A', price: 10, qty: 2 },
  { name: 'B', price: 5, qty: 1 },
  { name: 'C', price: 20, qty: 4 },
];

const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'orders',
      type: 'table',
      source: { path: 'rows' },
      columns: [
        { id: 'name', header: 'Name', cell: { path: 'name' } },
        { id: 'price', header: 'Price', cell: { path: 'price' }, align: 'end' },
        { id: 'qty', header: 'Qty', cell: { path: 'qty' } },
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

async function open(rows: JsonValue[] = ROWS): Promise<Page> {
  const page = await openDesigner(browser, { template: TEMPLATE, data: { rows } });
  await page.evaluate(() => {
    globalThis.__editor?.select(['orders']);
  });
  await page.getByTestId('table-designer').waitFor();
  return page;
}

async function table(page: Page): Promise<Record<string, unknown>> {
  const text = await page.evaluate(() =>
    JSON.stringify(globalThis.__editor?.getState().index.entries.get('orders')?.node),
  );
  const parsed: unknown = JSON.parse(text);
  if (typeof parsed !== 'object' || parsed === null) throw new Error('no table');
  return Object.fromEntries(Object.entries(parsed));
}

async function columnIds(page: Page): Promise<string[]> {
  const columns = (await table(page))['columns'];
  if (!Array.isArray(columns)) return [];
  return columns.flatMap((column: unknown) => {
    if (typeof column !== 'object' || column === null) return [];
    const id: unknown = Reflect.get(column, 'id');
    return typeof id === 'string' ? [id] : [];
  });
}

async function documentOf(page: Page): Promise<string> {
  return page.evaluate(() => JSON.stringify(globalThis.__editor?.getState().document ?? null));
}

async function headers(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [
      ...(document.querySelector('iframe')?.contentDocument?.querySelectorAll('thead th') ?? []),
    ].map((el) => el.textContent),
  );
}

async function undo(page: Page): Promise<boolean> {
  return page.evaluate(() => globalThis.__editor?.undo() ?? false);
}

describe('table columns', () => {
  it('edits the header, width and alignment of a column and shows them on the canvas', async () => {
    const page = await open();
    try {
      await page.getByLabel('Column 1 Header', { exact: true }).fill('Item');
      await expect.poll(() => headers(page)).toEqual(['Item', 'Price', 'Qty']);
      await page.getByLabel('Column 1 Width mode', { exact: true }).selectOption('fixed');
      expect(JSON.stringify((await table(page))['columns'])).toContain(
        '"width":{"mode":"fixed","value":30}',
      );
      await page.getByLabel('Column 1 Width value', { exact: true }).fill('45');
      expect(JSON.stringify((await table(page))['columns'])).toContain(
        '"width":{"mode":"fixed","value":45}',
      );
      await page.getByLabel('Column 1 Alignment', { exact: true }).selectOption('center');
      expect(JSON.stringify((await table(page))['columns'])).toContain('"align":"center"');
      await page.getByLabel('Column 1 Width mode', { exact: true }).selectOption('auto');
      expect(JSON.stringify((await table(page))['columns'])).toContain('"width":{"mode":"auto"}');
    } finally {
      await page.close();
    }
  });

  it('adds, duplicates, reorders and removes columns, each as one undo step', async () => {
    const page = await open();
    try {
      const original = await documentOf(page);
      await page.getByRole('button', { name: 'Add column', exact: true }).click();
      expect((await columnIds(page)).length).toBe(4);
      expect(new Set(await columnIds(page)).size).toBe(4);
      await page.getByRole('button', { name: 'Duplicate 2', exact: true }).click();
      expect((await columnIds(page)).length).toBe(5);
      await expect.poll(() => headers(page)).toContain('Price copy');
      await page.getByRole('button', { name: 'Move up 3', exact: true }).click();
      await expect.poll(async () => (await headers(page))[1]).toBe('Price copy');
      await page.getByRole('button', { name: 'Remove 1', exact: true }).click();
      expect((await columnIds(page)).length).toBe(4);
      for (let i = 0; i < 4; i += 1) expect(await undo(page)).toBe(true);
      expect(await documentOf(page)).toBe(original);
    } finally {
      await page.close();
    }
  });

  it('never removes the last column', async () => {
    const page = await open();
    try {
      await page.getByRole('button', { name: 'Remove 1', exact: true }).click();
      await page.getByRole('button', { name: 'Remove 1', exact: true }).click();
      expect((await columnIds(page)).length).toBe(1);
      await expect(
        page.getByRole('button', { name: 'Remove 1', exact: true }).isDisabled(),
      ).resolves.toBe(true);
    } finally {
      await page.close();
    }
  });

  it('edits cell content with the expression editor in the row scope', async () => {
    const page = await open();
    try {
      await expect(
        page
          .getByRole('group', { name: 'Column 1 Cell content', exact: true })
          .getByTestId('expr-preview-text')
          .textContent(),
      ).resolves.toBe('A');
      const combo = page.getByRole('combobox', { name: 'Column 1 Cell content: Data path' });
      await combo.fill('');
      await combo.focus();
      await page.keyboard.press('ArrowDown');
      const offered = await page.locator('[role="option"] code').allTextContents();
      expect(offered).toContain('price');
      expect(offered).toContain('qty');
      expect(offered).toContain('$index');
      await combo.fill('price');
      await combo.press('Enter');
      expect(JSON.stringify((await table(page))['columns'])).toContain('"cell":{"path":"price"}');
      await expect(
        page
          .getByRole('group', { name: 'Column 1 Cell content', exact: true })
          .getByTestId('expr-preview-text')
          .textContent(),
      ).resolves.toBe('10');
      await page.waitForFunction(
        () =>
          [
            ...(document
              .querySelector('iframe')
              ?.contentDocument?.querySelectorAll('tbody tr td:first-child') ?? []),
          ]
            .map((el) => el.textContent)
            .join(',') === '10,5,20',
      );
    } finally {
      await page.close();
    }
  });

  it('hides a column by a visibility condition and keeps the document valid', async () => {
    const page = await open();
    try {
      await page.getByText('More options 3', { exact: true }).click();
      await page.getByRole('button', { name: 'Add visibility condition 3', exact: true }).click();
      expect(JSON.stringify((await table(page))['columns'])).toContain('"visible":true');
      await page
        .getByLabel('Column 3 Visible when: Value kind', { exact: true })
        .selectOption('call');
      await page.getByLabel('Column 3 Visible when: Function', { exact: true }).selectOption('gt');
      await page
        .getByLabel('Column 3 Visible when Argument 2: Type of fixed value', { exact: true })
        .selectOption('number');
      await page.getByLabel('Column 3 Visible when Argument 2: Number', { exact: true }).fill('0');
      await page
        .getByLabel('Column 3 Visible when Argument 1: Value kind', { exact: true })
        .selectOption('call');
      await page
        .getByLabel('Column 3 Visible when Argument 1: Function', { exact: true })
        .selectOption('count');
      await page
        .getByLabel('Column 3 Visible when Argument 1 Argument 1: Value kind', { exact: true })
        .selectOption('path');
      const combo = page.getByRole('combobox', {
        name: 'Column 3 Visible when Argument 1 Argument 1: Data path',
      });
      await combo.fill('$rows');
      await combo.press('Enter');
      await expect.poll(() => headers(page)).toEqual(['Name', 'Price', 'Qty']);
      await page.getByLabel('Column 3 Visible when Argument 2: Number', { exact: true }).fill('9');
      await expect.poll(() => headers(page)).toEqual(['Name', 'Price']);
    } finally {
      await page.close();
    }
  });
});

describe('table footer', () => {
  it('builds a footer row with an aggregate of a column and shows the total', async () => {
    const page = await open();
    try {
      await page.getByRole('button', { name: 'Add footer row', exact: true }).click();
      await page.getByRole('button', { name: 'Add footer cell 1', exact: true }).click();
      await page
        .getByLabel('Footer row 1 Footer cell 2 mode', { exact: true })
        .selectOption('calculation');
      await page
        .getByLabel('Footer row 1 Footer cell 2 Aggregate', { exact: true })
        .selectOption('sum');
      await page
        .getByLabel('Footer row 1 Footer cell 2 of column', { exact: true })
        .selectOption('price');
      expect(JSON.stringify((await table(page))['footer'])).toContain(
        '"expr":{"fn":"sum","args":[{"path":"$rows"}],"of":{"path":"price"}}',
      );
      await expect(page.getByTestId('expr-preview-text').last().textContent()).resolves.toBe('35');
      await waitForFrameText(page, '35');
      await page.getByRole('button', { name: 'Add footer cell 1', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Add footer cell 1', exact: true }).isDisabled(),
      ).resolves.toBe(true);
    } finally {
      await page.close();
    }
  });

  it('refuses a span wider than the table and keeps the template', async () => {
    const page = await open();
    try {
      await page.getByRole('button', { name: 'Add footer row', exact: true }).click();
      const before = await documentOf(page);
      await page
        .getByLabel('Footer row 1 Footer cell 1 Columns spanned', { exact: true })
        .fill('5');
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('trims the footer in the same undo step when a column is removed', async () => {
    const page = await open();
    try {
      await page.getByRole('button', { name: 'Add footer row', exact: true }).click();
      await page.getByRole('button', { name: 'Add footer cell 1', exact: true }).click();
      await page.getByRole('button', { name: 'Add footer cell 1', exact: true }).click();
      const full = await documentOf(page);
      await page.getByRole('button', { name: 'Remove 3', exact: true }).click();
      const footer = (await table(page))['footer'];
      expect(JSON.stringify(footer)).toBe('[{"cells":[{"text":"Total"},{"text":""}]}]');
      expect(await undo(page)).toBe(true);
      expect(await documentOf(page)).toBe(full);
    } finally {
      await page.close();
    }
  });
});

describe('table options', () => {
  it('sets header repeat, striping, row breaks and the empty state', async () => {
    const page = await open();
    try {
      await page.getByLabel('Repeat header on each page', { exact: true }).uncheck();
      expect((await table(page))['repeatHeader']).toBe(false);
      await page.getByLabel('Striped rows', { exact: true }).check();
      expect((await table(page))['zebra']).toBe(true);
      await page.getByLabel('Row breaks', { exact: true }).selectOption('auto');
      expect((await table(page))['rowBreak']).toBe('auto');
      await page.getByLabel('When there are no rows', { exact: true }).selectOption('message');
      await page.getByLabel('Message', { exact: true }).fill('Nothing here');
      expect(JSON.stringify((await table(page))['emptyState'])).toBe(
        '{"mode":"message","text":"Nothing here"}',
      );
      await page.getByRole('tab', { name: 'Data' }).click();
      await page.locator('textarea[aria-label="Sample data"]').fill(JSON.stringify({ rows: [] }));
      await page.getByRole('button', { name: 'Apply' }).click();
      await waitForFrameText(page, 'Nothing here');
    } finally {
      await page.close();
    }
  });
});

describe('column selection on the canvas', () => {
  async function overlayMatchesHeader(
    page: Page,
    position: number,
  ): Promise<{ id: string | null; delta: number[] }> {
    return page.evaluate((index) => {
      const frame = document.querySelector('iframe');
      const header = frame?.contentDocument?.querySelectorAll('thead th')[index];
      const overlay = document.querySelector('[data-testid="column-overlay"]');
      if (frame === null || header === undefined || overlay === null)
        return { id: null, delta: [999] };
      const f = frame.getBoundingClientRect();
      const h = header.getBoundingClientRect();
      const o = overlay.getBoundingClientRect();
      return {
        id: overlay.getAttribute('data-column'),
        delta: [
          Math.abs(f.left + h.left - o.left),
          Math.abs(f.top + h.top - o.top),
          Math.abs(h.width - o.width),
          Math.abs(h.height - o.height),
        ],
      };
    }, position);
  }

  it('selects a column by clicking a header or a body cell with a matching overlay', async () => {
    const page = await open();
    try {
      const frame = page.frameLocator('iframe');
      await frame.locator('thead th').nth(1).click();
      await page.getByTestId('column-overlay').waitFor();
      let result = await overlayMatchesHeader(page, 1);
      expect(result.id).toBe('price');
      for (const d of result.delta) expect(d).toBeLessThanOrEqual(1);
      await frame.locator('tbody tr').first().locator('td').nth(2).click();
      await expect.poll(async () => (await overlayMatchesHeader(page, 2)).id).toBe('qty');
      result = await overlayMatchesHeader(page, 2);
      for (const d of result.delta) expect(d).toBeLessThanOrEqual(1);
      await expect(page.locator('[data-column="qty"][data-selected="true"]').count()).resolves.toBe(
        1,
      );
    } finally {
      await page.close();
    }
  });

  it('selects from the panel and clears the selection with another node', async () => {
    const page = await open();
    try {
      await page.getByRole('button', { name: 'Select column 1', exact: true }).click();
      await page.getByTestId('column-overlay').waitFor();
      expect((await overlayMatchesHeader(page, 0)).id).toBe('name');
      await page.evaluate(() => {
        globalThis.__editor?.select([]);
      });
      await expect(page.getByTestId('column-overlay').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('maps a clicked cell to the right column when an earlier column is hidden', async () => {
    const page = await open();
    try {
      await page.evaluate(() =>
        globalThis.__setNodeValue?.(
          'orders',
          'columns',
          JSON.stringify([
            { id: 'name', header: 'Name', cell: { path: 'name' }, visible: false },
            { id: 'price', header: 'Price', cell: { path: 'price' } },
            { id: 'qty', header: 'Qty', cell: { path: 'qty' } },
          ]),
        ),
      );
      await expect.poll(() => headers(page)).toEqual(['Price', 'Qty']);
      await page.frameLocator('iframe').locator('thead th').nth(1).click();
      await page.getByTestId('column-overlay').waitFor();
      const result = await overlayMatchesHeader(page, 1);
      expect(result.id).toBe('qty');
      for (const d of result.delta) expect(d).toBeLessThanOrEqual(1);
    } finally {
      await page.close();
    }
  });
});

describe('large sources', () => {
  it(
    'keeps a 5,000 row table interactive and previews aggregates over every row',
    { timeout: 120_000 },
    async () => {
      const rows: JsonValue[] = Array.from({ length: 5000 }, (_, i) => ({
        name: `R${String(i)}`,
        price: 1,
        qty: i,
      }));
      const start = Date.now();
      const page = await open(rows);
      try {
        expect(Date.now() - start).toBeLessThan(20_000);
        await expect(page.getByTestId('canvas-truncated').textContent()).resolves.toContain(
          'rows (50 of 5000)',
        );
        const rendered = await page.evaluate(
          () =>
            document.querySelector('iframe')?.contentDocument?.querySelectorAll('tbody tr').length,
        );
        expect(rendered).toBe(50);
        const timings = await page.evaluate(() => {
          const editor = globalThis.__editor;
          const out: number[] = [];
          for (let i = 0; i < 10; i += 1) {
            const t = performance.now();
            editor?.execute({
              kind: 'set',
              target: { kind: 'node', id: 'orders' },
              path: ['zebra'],
              value: i % 2 === 0,
            });
            out.push(performance.now() - t);
          }
          return out;
        });
        expect(Math.max(...timings)).toBeLessThan(1500);
        await page.getByRole('button', { name: 'Add footer row', exact: true }).click();
        await page.getByRole('button', { name: 'Add footer cell 1', exact: true }).click();
        await page
          .getByLabel('Footer row 1 Footer cell 2 mode', { exact: true })
          .selectOption('calculation');
        await page
          .getByLabel('Footer row 1 Footer cell 2 of column', { exact: true })
          .selectOption('qty');
        await expect(page.getByTestId('expr-preview-text').last().textContent()).resolves.toBe(
          '12497500',
        );
      } finally {
        await page.close();
      }
    },
  );
});
