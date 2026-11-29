import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'grid',
      type: 'table',
      source: { path: 'rows' },
      columns: [{ id: 'a', header: 'A', cell: { path: 'a' } }],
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

async function open(): Promise<Page> {
  const page = await openDesigner(browser, { template: TEMPLATE, data: { rows: [] } });
  await page.evaluate(() => {
    globalThis.__editor?.select(['grid']);
  });
  await page.getByTestId('table-designer').waitFor();
  return page;
}

function tableNode(page: Page): Promise<Record<string, unknown>> {
  return page
    .evaluate(() =>
      JSON.stringify(globalThis.__editor?.getState().index.entries.get('grid')?.node ?? {}),
    )
    .then((text) => {
      const parsed: unknown = JSON.parse(text);
      return typeof parsed === 'object' && parsed !== null
        ? Object.fromEntries(Object.entries(parsed))
        : {};
    });
}

function frameText(page: Page, selector: string): Promise<string[]> {
  return page.evaluate(
    (css) =>
      [...(document.querySelector('iframe')?.contentDocument?.querySelectorAll(css) ?? [])].map(
        (element) => element.textContent,
      ),
    selector,
  );
}

function cells(node: Record<string, unknown>): string[][] {
  const rows = node['rows'];
  if (!Array.isArray(rows)) return [];
  return rows.map((row: unknown) => {
    const list: unknown = typeof row === 'object' && row !== null ? Reflect.get(row, 'cells') : [];
    return Array.isArray(list)
      ? list.map((cell: unknown) => {
          const text: unknown =
            typeof cell === 'object' && cell !== null ? Reflect.get(cell, 'text') : '';
          return typeof text === 'string' ? text : '';
        })
      : [];
  });
}

describe('large fixed row lists', () => {
  it('shows the first 40 rows in the panel and the rest on demand', async () => {
    const page = await open();
    try {
      await page.getByLabel('Number of rows', { exact: true }).fill('100');
      await page.getByRole('button', { name: 'Apply size', exact: true }).click();
      await expect(page.getByTestId('table-rows').locator('[data-body-row]').count()).resolves.toBe(
        40,
      );
      await page.getByRole('button', { name: 'Show more rows (60)' }).click();
      await expect(page.getByTestId('table-rows').locator('[data-body-row]').count()).resolves.toBe(
        80,
      );
      await page.getByRole('button', { name: 'Show more rows (20)' }).click();
      await expect(page.getByTestId('table-rows').locator('[data-body-row]').count()).resolves.toBe(
        100,
      );
      expect(cells(await tableNode(page))).toHaveLength(100);
    } finally {
      await page.close();
    }
  });
});

describe('table quick setup', () => {
  it('sets the number of rows and columns from the two inputs', async () => {
    const page = await open();
    try {
      await page.getByLabel('Number of rows', { exact: true }).fill('3');
      await page.getByLabel('Number of columns', { exact: true }).fill('4');
      await page.getByRole('button', { name: 'Apply size', exact: true }).click();
      const node = await tableNode(page);
      expect(cells(node)).toHaveLength(3);
      expect(cells(node)[0]).toHaveLength(4);
      expect(Array.isArray(node['columns']) && node['columns'].length).toBe(4);
      await expect(page.getByTestId('table-rows').locator('[data-body-row]').count()).resolves.toBe(
        3,
      );
      await page.evaluate(() => globalThis.__editor?.undo());
      expect(cells(await tableNode(page))).toHaveLength(0);
    } finally {
      await page.close();
    }
  });

  it('keeps the entered text when the size changes and clamps invalid counts', async () => {
    const page = await open();
    try {
      await page.getByLabel('Number of rows', { exact: true }).fill('2');
      await page.getByRole('button', { name: 'Apply size', exact: true }).click();
      await page.getByRole('textbox', { name: 'Row 1 Cell 1', exact: true }).fill('keep');
      await page.getByLabel('Number of rows', { exact: true }).fill('5');
      await page.getByLabel('Number of columns', { exact: true }).fill('0');
      await page.getByRole('button', { name: 'Apply size', exact: true }).click();
      const node = await tableNode(page);
      expect(cells(node)).toHaveLength(5);
      expect(cells(node)[0]).toEqual(['keep']);
    } finally {
      await page.close();
    }
  });

  it('applies every template as one undoable step and renders it', async () => {
    const page = await open();
    try {
      const before = await tableNode(page);
      await page.getByRole('button', { name: 'Apply template Dark header', exact: true }).click();
      const node = await tableNode(page);
      expect(cells(node).length).toBeGreaterThan(0);
      expect(node['zebra']).toBe(true);
      expect(node['headerStyle']).toMatchObject({ fontWeight: 'bold' });
      expect(node['source']).toBeUndefined();
      await page.waitForFunction(
        () =>
          (document.querySelector('iframe')?.contentDocument?.querySelectorAll('tbody tr').length ??
            0) > 1,
      );
      await page.evaluate(() => globalThis.__editor?.undo());
      expect(await tableNode(page)).toEqual(before);
      await page.getByRole('button', { name: 'Apply template Data list', exact: true }).click();
      const data = await tableNode(page);
      expect(data['source']).toEqual({ path: 'rows' });
      expect(data['rows']).toBeUndefined();
    } finally {
      await page.close();
    }
  });
});

describe('table rows and formatting', () => {
  async function withRows(page: Page): Promise<void> {
    await page.getByLabel('Number of rows', { exact: true }).fill('2');
    await page.getByLabel('Number of columns', { exact: true }).fill('2');
    await page.getByRole('button', { name: 'Apply size', exact: true }).click();
  }

  it('edits cell text, shows it on the canvas and manages rows', async () => {
    const page = await open();
    try {
      await withRows(page);
      await page.getByRole('textbox', { name: 'Row 1 Cell 1', exact: true }).fill('Pen');
      await page.getByRole('textbox', { name: 'Row 2 Cell 2', exact: true }).fill('9');
      await page.waitForFunction(
        () =>
          document
            .querySelector('iframe')
            ?.contentDocument?.querySelector('html')
            ?.textContent.includes('Pen') === true,
      );
      await page.getByRole('button', { name: 'Add row', exact: true }).click();
      expect(cells(await tableNode(page))).toHaveLength(3);
      await page.getByRole('button', { name: 'Insert row below 1', exact: true }).click();
      expect(cells(await tableNode(page))[1]).toEqual(['', '']);
      await page.getByRole('button', { name: 'Duplicate row 1', exact: true }).click();
      expect(cells(await tableNode(page))[1]).toEqual(['Pen', '']);
      await page.getByRole('button', { name: 'Move row down 1', exact: true }).click();
      expect(cells(await tableNode(page))[0]).toEqual(['Pen', '']);
      await page.getByRole('button', { name: 'Remove row 1', exact: true }).click();
      expect(cells(await tableNode(page))).toHaveLength(4);
      await page.getByRole('button', { name: 'Add column', exact: true }).click();
      expect(cells(await tableNode(page)).every((row) => row.length === 3)).toBe(true);
      await page.getByRole('button', { name: 'Remove 3', exact: true }).click();
      expect(cells(await tableNode(page)).every((row) => row.length === 2)).toBe(true);
    } finally {
      await page.close();
    }
  });

  it('formats one cell, one row and the header independently', async () => {
    const page = await open();
    try {
      await withRows(page);
      await page.getByRole('button', { name: 'Format cell 1.2', exact: true }).click();
      const panel = page.getByRole('group', { name: 'Cell formatting 1.2', exact: true });
      await panel.getByRole('button', { name: 'Bold', exact: true }).click();
      await panel.getByLabel('Background', { exact: true }).fill('#ffeeaa');
      await panel.getByLabel('Columns spanned', { exact: true }).fill('1');
      await page.getByRole('button', { name: 'Format row 2', exact: true }).click();
      await page
        .getByRole('group', { name: 'Row formatting 2', exact: true })
        .getByRole('button', { name: 'Italic', exact: true })
        .click();
      await page
        .getByRole('group', { name: 'Header row', exact: true })
        .last()
        .getByLabel('Background', { exact: true })
        .fill('#112233');
      const node = await tableNode(page);
      const rows = node['rows'];
      if (!Array.isArray(rows)) throw new Error('no rows');
      expect(rows[0]).toMatchObject({
        cells: [{ text: '' }, { style: { fontWeight: 'bold', background: '#ffeeaa' } }],
      });
      expect(rows[1]).toMatchObject({ style: { fontStyle: 'italic' } });
      expect(node['headerStyle']).toMatchObject({ background: '#112233' });
      await page.waitForFunction(
        () =>
          document
            .querySelector('iframe')
            ?.contentDocument?.querySelector('html')
            ?.outerHTML.includes('#112233') === true,
      );
      const html = await page.evaluate(
        () =>
          document.querySelector('iframe')?.contentDocument?.querySelector('html')?.outerHTML ?? '',
      );
      expect(html).toContain('#ffeeaa');
      expect(html).toContain('#112233');
      await page.getByRole('button', { name: 'Format cell 1.2', exact: true }).click();
      await page
        .getByRole('group', { name: 'Cell formatting 1.2', exact: true })
        .getByRole('button', { name: 'Clear formatting' })
        .click();
      const cleared = await tableNode(page);
      expect(JSON.stringify(cleared['rows'])).not.toContain('ffeeaa');
    } finally {
      await page.close();
    }
  });

  it('lets a fixed cell span columns and calculates a value', async () => {
    const page = await open();
    try {
      await withRows(page);
      await page.getByRole('button', { name: 'Format cell 1.1', exact: true }).click();
      await page
        .getByRole('group', { name: 'Cell formatting 1.1', exact: true })
        .getByLabel('Columns spanned', { exact: true })
        .fill('2');
      await page.waitForFunction(
        () =>
          document
            .querySelector('iframe')
            ?.contentDocument?.querySelector('tbody td[colspan="2"]') !== null,
      );
      await page
        .getByRole('group', { name: 'Cell formatting 1.1', exact: true })
        .getByRole('combobox', { name: 'Cell', exact: true })
        .click();
      await page.getByRole('option', { name: 'Calculation', exact: true }).click();
      expect(JSON.stringify((await tableNode(page))['rows'])).toContain('"expr"');
      await page.waitForFunction(
        () =>
          document.querySelector('iframe')?.contentDocument?.querySelectorAll('thead th').length ===
          2,
      );
      expect(await frameText(page, 'thead th')).toEqual(['A', 'Column 2']);
    } finally {
      await page.close();
    }
  });

  it('keeps the panel readable: every control has a visible label and nothing overflows', async () => {
    const page = await open();
    try {
      await withRows(page);
      const unlabeled = await page.evaluate(() => {
        const root = document.querySelector('[data-testid="table-designer"]');
        const controls = [
          ...(root?.querySelectorAll('input:not([type=checkbox]), select, textarea') ?? []),
        ];
        return controls.filter((control) => {
          const id = control.getAttribute('id');
          const own = control.closest('label') !== null;
          const linked = id !== null && root?.querySelector(`label[for="${id}"]`) !== null;
          return !own && !linked && control.getAttribute('aria-label') === null;
        }).length;
      });
      expect(unlabeled).toBe(0);
      const overflow = await page.evaluate(() => {
        const panel = document.querySelector('.dsd-right');
        return panel === null ? 0 : panel.scrollWidth - panel.clientWidth;
      });
      expect(overflow).toBeLessThanOrEqual(1);
    } finally {
      await page.close();
    }
  });
});
