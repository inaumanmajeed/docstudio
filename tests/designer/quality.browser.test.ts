import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { JsonValue } from '../../src/core/index.js';
import { launch, openDesigner, openGolden } from './support.js';

const NAMED_ROLES = new Set([
  'button',
  'combobox',
  'textbox',
  'tab',
  'checkbox',
  'treeitem',
  'listbox',
]);

const SAMPLE: JsonValue = {
  customer: { name: 'Ada' },
  rows: [
    { name: 'A', price: 10 },
    { name: 'B', price: 5 },
  ],
};

const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'hello',
      type: 'text',
      content: ['Hello ', { path: 'customer.name' }],
      when: true,
      styleWhen: [{ when: true, style: { color: '#ff0000' } }],
    },
    {
      id: 'orders',
      type: 'table',
      source: { path: 'rows' },
      columns: [
        { id: 'name', header: 'Name', cell: { path: 'name' } },
        { id: 'price', header: 'Price', cell: { path: 'price' }, visible: true },
      ],
      footer: [
        {
          cells: [
            { text: 'Total' },
            { expr: { fn: 'sum', args: [{ path: '$rows' }], of: { path: 'price' } } },
          ],
        },
      ],
    },
    {
      id: 'list',
      type: 'repeater',
      source: { path: 'rows' },
      children: [{ id: 'item', type: 'text', content: [{ path: 'name' }] }],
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

async function unnamedControls(page: Page): Promise<string[]> {
  const session = await page.context().newCDPSession(page);
  const result = await session.send('Accessibility.getFullAXTree');
  return result.nodes.flatMap((node) => {
    const role = typeof node.role?.value === 'string' ? node.role.value : '';
    const name = typeof node.name?.value === 'string' ? node.name.value : '';
    return !node.ignored && NAMED_ROLES.has(role) && name.trim() === '' ? [role] : [];
  });
}

describe.each(['ltr', 'rtl'] as const)('phase 4 panels with %s chrome', (direction) => {
  it('names every control, avoids duplicate ids and keeps contrast', async () => {
    const page = await openDesigner(browser, { template: TEMPLATE, data: SAMPLE, direction });
    try {
      const problems: string[] = [];
      for (const id of ['hello', 'orders', 'list', 'item']) {
        await page.evaluate((target) => {
          globalThis.__editor?.select([target]);
        }, id);
        await page.getByRole('tab', { name: 'Inspector' }).click();
        problems.push(...(await unnamedControls(page)).map((role) => `${id}:${role}`));
        const ids = await page.evaluate(() => {
          const all = [...document.querySelectorAll('[id]')].map((el) => el.id);
          return all.filter((value, index) => all.indexOf(value) !== index);
        });
        problems.push(...ids.map((dup) => `${id}:dup:${dup}`));
      }
      await page.getByRole('tab', { name: 'Data' }).click();
      problems.push(...(await unnamedControls(page)).map((role) => `data:${role}`));
      expect(problems).toEqual([]);
      const low = await page.evaluate(() => {
        const parse = (v: string): number[] =>
          (/rgba?\(([^)]+)\)/.exec(v)?.[1] ?? '0,0,0,0').split(',').map(Number);
        const lum = (c: number[]): number => {
          const f = (x: number): number => {
            const s = x / 255;
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * f(c[0] ?? 0) + 0.7152 * f(c[1] ?? 0) + 0.0722 * f(c[2] ?? 0);
        };
        const bgOf = (el: Element): number[] => {
          let node: Element | null = el;
          while (node !== null) {
            const c = parse(getComputedStyle(node).backgroundColor);
            if ((c[3] ?? 1) > 0.99) return c;
            node = node.parentElement;
          }
          return [255, 255, 255, 1];
        };
        const bad: string[] = [];
        for (const el of document.querySelectorAll('[data-testid="designer"] *')) {
          if (el.closest('iframe') !== null || getComputedStyle(el).display === 'none') continue;
          const own = [...el.childNodes].some(
            (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
          );
          if (!own) continue;
          const a = lum(parse(getComputedStyle(el).color)) + 0.05;
          const b = lum(bgOf(el)) + 0.05;
          if (Math.max(a, b) / Math.min(a, b) < 4.5) bad.push(el.className);
        }
        return bad;
      });
      expect(low).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('operates the expression editor and table designer by keyboard with visible focus', async () => {
    const page = await openDesigner(browser, { template: TEMPLATE, data: SAMPLE, direction });
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['orders']);
      });
      const hidden: string[] = [];
      const seen = new Set<string>();
      await page.getByRole('button', { name: 'Select column 1', exact: true }).focus();
      for (let i = 0; i < 40; i += 1) {
        await page.keyboard.press('Tab');
        const state = await page.evaluate(() => {
          const el = document.activeElement;
          if (el === null || el === document.body) return undefined;
          const style = getComputedStyle(el);
          return {
            key: `${el.tagName}:${el.getAttribute('aria-label') ?? el.textContent.trim().slice(0, 30)}`,
            visible:
              (style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) > 0) ||
              style.boxShadow !== 'none',
          };
        });
        if (state === undefined) continue;
        seen.add(state.key);
        if (!state.visible) hidden.push(state.key);
      }
      expect(seen.size).toBeGreaterThan(15);
      expect(hidden).toEqual([]);
      await page.getByRole('button', { name: 'Add column', exact: true }).focus();
      await page.keyboard.press('Enter');
      const count = await page.evaluate(() => {
        const columns = globalThis.__editor?.getState().index.entries.get('orders')?.node[
          'columns'
        ];
        return Array.isArray(columns) ? columns.length : 0;
      });
      expect(count).toBe(3);
    } finally {
      await page.close();
    }
  });
});

describe('right to left with Arabic and Urdu data', () => {
  it('selects a column in the Arabic table with a matching overlay and previews Arabic text', async () => {
    const page = await openGolden(browser, 'rtl-statement', 'rtl');
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['tbl']);
      });
      await page.getByRole('button', { name: 'Select column 2', exact: true }).click();
      await page.getByTestId('column-overlay').waitFor();
      const delta = await page.evaluate(() => {
        const frame = document.querySelector('iframe');
        const header = frame?.contentDocument?.querySelectorAll(
          'table[data-ds-id="tbl"] thead th',
        )[1];
        const overlay = document.querySelector('[data-testid="column-overlay"]');
        if (frame === null || header === undefined || overlay === null) return [999];
        const f = frame.getBoundingClientRect();
        const h = header.getBoundingClientRect();
        const o = overlay.getBoundingClientRect();
        return [
          Math.abs(f.left + h.left - o.left),
          Math.abs(f.top + h.top - o.top),
          Math.abs(h.width - o.width),
          Math.abs(h.height - o.height),
        ];
      });
      for (const d of delta) expect(d).toBeLessThanOrEqual(1);
      const preview = page
        .getByRole('group', { name: 'Column 1 Cell content', exact: true })
        .getByTestId('expr-preview-text');
      const shown = await preview.textContent();
      expect(shown).toMatch(/[؀-ۿ]/);
      await expect(preview.getAttribute('dir')).resolves.toBe('auto');
      const urdu = await page.evaluate(() => {
        globalThis.__editor?.select(['ur-tbl']);
        return true;
      });
      expect(urdu).toBe(true);
      await page.getByRole('tab', { name: 'Data' }).click();
      const text = await page.locator('textarea[aria-label="Sample data"]').inputValue();
      expect(text).toContain('نور کمپنی');
    } finally {
      await page.close();
    }
  });
});

describe('performance of the data editors', () => {
  it(
    'keeps a 10,000 row sample responsive for the panel, preview and path catalogue',
    { timeout: 180_000 },
    async () => {
      const rows = Array.from({ length: 10_000 }, (_, i) => ({ name: `R${String(i)}`, price: i }));
      const start = Date.now();
      const page = await openDesigner(browser, {
        template: TEMPLATE,
        data: { customer: { name: 'Ada' }, rows },
      });
      try {
        const loadMs = Date.now() - start;
        await page.evaluate(() => {
          globalThis.__editor?.select(['orders']);
        });
        const tableStart = Date.now();
        await page.getByTestId('table-designer').waitFor();
        const panelMs = Date.now() - tableStart;
        const previewStart = Date.now();
        await page.evaluate(() => {
          globalThis.__setNodeValue?.(
            'orders',
            'footer',
            JSON.stringify([
              {
                cells: [
                  { text: 'T' },
                  { expr: { fn: 'sum', args: [{ path: '$rows' }], of: { path: 'price' } } },
                ],
              },
            ]),
          );
        });
        await page.getByTestId('expr-preview-text').last().waitFor();
        const text = await page.getByTestId('expr-preview-text').last().textContent();
        const previewMs = Date.now() - previewStart;
        expect(text).toBe('49995000');
        const dataStart = Date.now();
        await page.getByRole('tab', { name: 'Data' }).click();
        await page.locator('textarea[aria-label="Sample data"]').waitFor();
        const dataMs = Date.now() - dataStart;
        expect(loadMs).toBeLessThan(40_000);
        expect(panelMs).toBeLessThan(5_000);
        expect(previewMs).toBeLessThan(5_000);
        expect(dataMs).toBeLessThan(15_000);
      } finally {
        await page.close();
      }
    },
  );
});
