import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

const BUDGETS = {
  selectManyMs: 2_000,
  editManyMs: 2_000,
  switchSelectionMs: 300,
  templateRowsMs: 3_000,
} as const;

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

function document1000(): unknown {
  const body: unknown[] = [];
  for (let index = 0; index < 1000; index += 1) {
    body.push({
      id: `t${String(index)}`,
      type: 'text',
      content: [`Row ${String(index)}`],
      style: { fontSize: 10 + (index % 3) },
    });
  }
  body.push({
    id: 'grid',
    type: 'table',
    source: { path: 'rows' },
    columns: [{ id: 'a', header: 'A', cell: { path: 'a' } }],
  });
  return { schemaVersion: '1.0.0', body };
}

describe('inspector performance', () => {
  it('selects, edits and undoes 200 elements within budget', async () => {
    const page = await openDesigner(browser, {
      template: document1000(),
      data: { rows: [] },
      viewport: { width: 1600, height: 1000 },
    });
    try {
      const ids = Array.from({ length: 200 }, (_, index) => `t${String(index)}`);
      const select = await page.evaluate(async (list) => {
        const start = performance.now();
        globalThis.__editor?.select(list);
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const title = document.querySelector('.dsd-insp-title h2')?.textContent ?? '';
        return { ms: performance.now() - start, title };
      }, ids);
      expect(select.title).toBe('200 elements selected');
      expect(select.ms).toBeLessThan(BUDGETS.selectManyMs);
      const size = page.getByLabel('Size', { exact: true });
      const start = Date.now();
      await size.fill('14');
      await page.waitForFunction(() => document.querySelectorAll('iframe').length > 0);
      const editMs = Date.now() - start;
      expect(editMs).toBeLessThan(BUDGETS.editManyMs);
      const undone = await page.evaluate(() => {
        globalThis.__editor?.undo();
        const sizes = new Set<unknown>();
        for (let index = 0; index < 200; index += 1) {
          const node: unknown = globalThis.__editor
            ?.getState()
            .index.entries.get(`t${String(index)}`)?.node;
          const style: unknown =
            typeof node === 'object' && node !== null ? Reflect.get(node, 'style') : undefined;
          sizes.add(
            typeof style === 'object' && style !== null
              ? Reflect.get(style, 'fontSize')
              : undefined,
          );
        }
        return [...sizes].sort();
      });
      expect(undone).toEqual([10, 11, 12]);
      process.stdout.write(
        `inspector performance: select 200 ${select.ms.toFixed(0)} ms, edit 200 ${String(editMs)} ms\n`,
      );
    } finally {
      await page.close();
    }
  });

  it('switches the inspector between elements quickly', async () => {
    const page = await openDesigner(browser, {
      template: document1000(),
      data: { rows: [] },
      viewport: { width: 1600, height: 1000 },
    });
    try {
      const average = await page.evaluate(async () => {
        const start = performance.now();
        for (let index = 0; index < 40; index += 1) {
          globalThis.__editor?.select([index % 2 === 0 ? `t${String(index)}` : 'grid']);
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
        return (performance.now() - start) / 40;
      });
      expect(average).toBeLessThan(BUDGETS.switchSelectionMs);
      process.stdout.write(`inspector performance: selection switch ${average.toFixed(1)} ms\n`);
    } finally {
      await page.close();
    }
  });

  it('applies a table template to 200 rows and 8 columns within budget', async () => {
    const page = await openDesigner(browser, {
      template: document1000(),
      data: { rows: [] },
      viewport: { width: 1600, height: 1000 },
    });
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['grid']);
      });
      await page.getByLabel('Number of rows', { exact: true }).fill('200');
      await page.getByLabel('Number of columns', { exact: true }).fill('8');
      const start = Date.now();
      await page.getByRole('button', { name: 'Apply template Striped', exact: true }).click();
      await page.waitForFunction(() => {
        const node: unknown = globalThis.__editor?.getState().index.entries.get('grid')?.node;
        const rows: unknown =
          typeof node === 'object' && node !== null ? Reflect.get(node, 'rows') : undefined;
        return Array.isArray(rows) && rows.length === 200;
      });
      const ms = Date.now() - start;
      expect(ms).toBeLessThan(BUDGETS.templateRowsMs);
      process.stdout.write(`inspector performance: table template 200x8 ${String(ms)} ms\n`);
    } finally {
      await page.close();
    }
  });
});
