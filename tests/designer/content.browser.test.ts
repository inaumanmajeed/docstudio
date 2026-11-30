import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { JsonValue } from '../../src/core/index.js';
import { styleFields } from '../../src/designer/schema-fields.js';
import { launch, openDesigner, pick } from './support.js';

const SAMPLE: JsonValue = { customer: { name: 'Ada' }, total: 42.5 };

const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [
    { id: 'hello', type: 'text', content: ['Hello ', { path: 'customer.name' }] },
    {
      id: 'badge',
      type: 'text',
      content: ['VIP'],
      when: { fn: 'gt', args: [{ path: 'total' }, 100] },
    },
    {
      id: 'tag',
      type: 'text',
      content: ['Tag'],
      styleWhen: [
        { when: { fn: 'gt', args: [{ path: 'total' }, 10] }, style: { color: '#ff0000' } },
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

async function open(select: string): Promise<Page> {
  const page = await openDesigner(browser, { template: TEMPLATE, data: SAMPLE });
  await page.evaluate((id) => {
    globalThis.__editor?.select([id]);
  }, select);
  return page;
}

async function nodeJson(page: Page, id: string): Promise<Record<string, unknown>> {
  const text = await page.evaluate(
    (target) => JSON.stringify(globalThis.__editor?.getState().index.entries.get(target)?.node),
    id,
  );
  const parsed: unknown = JSON.parse(text);
  if (typeof parsed !== 'object' || parsed === null) throw new Error('no node');
  return Object.fromEntries(Object.entries(parsed));
}

async function documentOf(page: Page): Promise<string> {
  return page.evaluate(() => JSON.stringify(globalThis.__editor?.getState().document ?? null));
}

describe('text segments', () => {
  it('mixes literals and bindings and round trips to the exact template JSON', async () => {
    const page = await open('hello');
    try {
      await expect(
        page.getByRole('list', { name: 'Text content' }).locator('li').count(),
      ).resolves.toBe(2);
      await page.getByRole('button', { name: 'Add text' }).click();
      await page.getByRole('button', { name: 'Add binding' }).click();
      const content = (await nodeJson(page, 'hello'))['content'];
      expect(Array.isArray(content) ? JSON.stringify(content.slice(0, 3)) : '').toBe(
        JSON.stringify(['Hello ', { path: 'customer.name' }, 'Text']),
      );
      expect(Array.isArray(content) && content.length === 4).toBe(true);
      await page.getByRole('button', { name: /^Segment 4:/ }).click();
      const combo = page.getByRole('combobox', { name: 'Segment 4: Data path' });
      await combo.fill('total');
      await combo.press('Enter');
      await page.getByRole('button', { name: 'Move up 4' }).click();
      await page.getByRole('button', { name: 'Remove 1' }).click();
      expect((await nodeJson(page, 'hello'))['content']).toEqual([
        { path: 'customer.name' },
        { path: 'total' },
        'Text',
      ]);
    } finally {
      await page.close();
    }
  });

  it('makes each segment edit one undo step', async () => {
    const page = await open('hello');
    try {
      const before = await documentOf(page);
      await page.getByRole('button', { name: 'Add text' }).click();
      expect(await documentOf(page)).not.toBe(before);
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('edits a literal segment by typing and coalesces the typing into one undo step', async () => {
    const page = await open('hello');
    try {
      const before = await documentOf(page);
      await page.getByRole('button', { name: /^Segment 1:/ }).click();
      const field = page.getByLabel('Segment 1: Text', { exact: true });
      await field.click();
      await page.keyboard.press('End');
      await page.keyboard.type('dear ');
      expect((await nodeJson(page, 'hello'))['content']).toEqual([
        'Hello dear ',
        { path: 'customer.name' },
      ]);
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('keeps the designer mounted and error free during rapid typing', async () => {
    const page = await open('hello');
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    try {
      await page.getByRole('button', { name: /^Segment 1:/ }).click();
      const field = page.getByLabel('Segment 1: Text', { exact: true });
      await field.click();
      await page.keyboard.press('End');
      for (let round = 0; round < 12; round += 1) {
        await page.keyboard.type('ab cd ');
      }
      expect((await nodeJson(page, 'hello'))['content']).toEqual([
        `Hello ${'ab cd '.repeat(12)}`,
        { path: 'customer.name' },
      ]);
      await expect(page.getByTestId('designer').count()).resolves.toBe(1);
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('previews a missing binding as the active missing data policy shows it', async () => {
    const page = await open('hello');
    try {
      await page.getByRole('button', { name: 'Add binding' }).click();
      await page.getByRole('button', { name: /^Segment 3:/ }).click();
      const combo = page.getByRole('combobox', { name: 'Segment 3: Data path' });
      await combo.fill('nothing.here');
      await combo.press('Enter');
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toBe('-');
      await page.evaluate(() => {
        globalThis.__editor?.execute({
          kind: 'set',
          target: { kind: 'template' },
          path: ['config', 'missingData'],
          value: 'blank',
        });
      });
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toBe('');
      await expect(page.getByTestId('expr-preview-binding').textContent()).resolves.toBe('missing');
    } finally {
      await page.close();
    }
  });
});

describe('conditions', () => {
  it('adds and removes a condition as undoable commands', async () => {
    const page = await open('hello');
    try {
      const before = await documentOf(page);
      await page.getByRole('button', { name: 'Add condition' }).click();
      expect((await nodeJson(page, 'hello'))['when']).toBe(true);
      await expect(page.getByTestId('expr-preview-binding').textContent()).resolves.toBe('shown');
      await page.getByRole('button', { name: 'Remove condition' }).click();
      expect((await nodeJson(page, 'hello'))['when']).toBeUndefined();
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('marks a node hidden by its condition without deleting it', async () => {
    const page = await open('badge');
    try {
      await expect(page.getByTestId('expr-preview-binding').textContent()).resolves.toBe('hidden');
      const row = page.locator('[data-layer="badge"]');
      await expect(row.getAttribute('data-condition')).resolves.toBe('hidden');
      await expect(row.textContent()).resolves.toContain('hidden by condition');
      expect(await nodeJson(page, 'badge')).toHaveProperty('when');
      const shown = await page.evaluate(
        () =>
          document
            .querySelector('iframe')
            ?.contentDocument?.querySelector('[data-ds-id="badge"]') !== null,
      );
      expect(shown).toBe(false);
      await page.getByLabel('Condition Argument 2: Number', { exact: true }).fill('10');
      await expect(page.getByTestId('expr-preview-binding').textContent()).resolves.toBe('shown');
      await expect(
        page.locator('[data-layer="badge"]').getAttribute('data-condition'),
      ).resolves.toBeNull();
      await page.waitForFunction(
        () =>
          document
            .querySelector('iframe')
            ?.contentDocument?.querySelector('[data-ds-id="badge"]') !== null,
      );
    } finally {
      await page.close();
    }
  });
});

describe('conditional styles', () => {
  it('offers only schema style properties and edits rules as undoable commands', async () => {
    const page = await open('tag');
    try {
      await page.getByRole('combobox', { name: 'Add style property 1', exact: true }).click();
      const entries = await page
        .locator('[role="listbox"] [role="option"]')
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-value') ?? ''));
      await page.keyboard.press('Escape');
      const allowed = styleFields().map((field) => field.key);
      const offered = entries.filter((value) => value !== '');
      expect(offered.length).toBeGreaterThan(5);
      expect(offered.every((key) => allowed.includes(key))).toBe(true);
      expect(offered).not.toContain('color');
      const before = await documentOf(page);
      await pick(page, 'Add style property 1', 'fontSize');
      const rules = (await nodeJson(page, 'tag'))['styleWhen'];
      expect(rules).toEqual([
        {
          when: { fn: 'gt', args: [{ path: 'total' }, 10] },
          style: { color: '#ff0000', fontSize: 10 },
        },
      ]);
      await page.getByLabel('Rule 1 fontSize', { exact: true }).fill('14');
      expect(JSON.stringify((await nodeJson(page, 'tag'))['styleWhen'])).toContain('"fontSize":14');
      await page.getByRole('button', { name: 'Remove fontSize 1' }).click();
      expect(JSON.stringify((await nodeJson(page, 'tag'))['styleWhen'])).not.toContain('fontSize');
      await page.getByRole('button', { name: 'Add rule' }).click();
      await expect(page.locator('[data-rule]').count()).resolves.toBe(2);
      await page.getByRole('button', { name: 'Remove rule 2' }).click();
      await page.getByRole('button', { name: 'Remove rule 1' }).click();
      expect(await nodeJson(page, 'tag')).not.toHaveProperty('styleWhen');
      for (let i = 0; i < 20; i += 1) {
        if (!(await page.evaluate(() => globalThis.__editor?.undo() ?? false))) break;
      }
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('refuses a rule property value that is not valid', async () => {
    const page = await open('tag');
    try {
      const before = await documentOf(page);
      await page.getByLabel('Rule 1 color', { exact: true }).fill('url(javascript:alert(1))');
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });
});
