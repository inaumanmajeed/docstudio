import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  EXPRESSION_FUNCTIONS,
  createFormatterRegistry,
  evaluateExpression,
  parseExpression,
  rootScope,
  type Expr,
  type JsonValue,
} from '../../src/core/index.js';
import { isValidExpression } from '../../src/designer/index.js';
import { launch, openDesigner } from './support.js';

const SAMPLE: JsonValue = {
  customer: { name: 'Ada' },
  total: 42.5,
  flag: true,
  missing: null,
  items: [{ price: 10 }, { price: 5 }],
};

const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [{ id: 'code', type: 'qr', value: 'x', size: 30 }],
};

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

async function open(): Promise<Page> {
  const page = await openDesigner(browser, { template: TEMPLATE, data: SAMPLE });
  await page.evaluate(() => {
    globalThis.__editor?.select(['code']);
  });
  await page.getByLabel('value: Value kind', { exact: true }).waitFor();
  return page;
}

async function valueOf(page: Page): Promise<unknown> {
  const text = await page.evaluate(() =>
    JSON.stringify(globalThis.__editor?.getState().index.entries.get('code')?.node['value']),
  );
  return JSON.parse(text);
}

async function setValue(page: Page, value: Expr): Promise<void> {
  await page.evaluate((next) => {
    globalThis.__editor?.execute({
      kind: 'set',
      target: { kind: 'node', id: 'code' },
      path: ['value'],
      value: next,
    });
  }, value);
}

function expected(expr: Expr): unknown {
  const parsed = parseExpression(expr);
  if (parsed.expression === undefined) throw new Error('invalid expression');
  return evaluateExpression(parsed.expression, rootScope(SAMPLE), {
    formatters: createFormatterRegistry({ locale: 'en' }),
  }).value;
}

describe('expression editor', () => {
  it('creates every function with a valid number of arguments', async () => {
    const page = await open();
    try {
      await page.getByLabel('value: Value kind', { exact: true }).selectOption('call');
      for (const name of Object.keys(EXPRESSION_FUNCTIONS)) {
        await page.getByLabel('value: Function', { exact: true }).selectOption(name);
        const value = await valueOf(page);
        expect(typeof value === 'object' && value !== null && Reflect.get(value, 'fn')).toBe(name);
        expect(isValidExpression(value), name).toBe(true);
        await expect(page.locator('.dsd-expr [role="alert"]').count()).resolves.toBe(0);
      }
    } finally {
      await page.close();
    }
  });

  it('builds a calculation with a path, an aggregate and a per item part', async () => {
    const page = await open();
    try {
      await page.getByLabel('value: Value kind', { exact: true }).selectOption('call');
      await page.getByLabel('value: Function', { exact: true }).selectOption('sum');
      await page.getByLabel('value Argument 1: Value kind', { exact: true }).selectOption('path');
      const first = page.getByRole('combobox', { name: 'value Argument 1: Data path' });
      await first.fill('items');
      await first.press('Enter');
      await page.getByLabel('value: Per item', { exact: true }).check();
      const item = page.getByRole('combobox', { name: 'value Per item: Data path' });
      await item.fill('price');
      await item.press('Enter');
      expect(await valueOf(page)).toEqual({
        fn: 'sum',
        args: [{ path: 'items' }],
        of: { path: 'price' },
      });
      await expect(page.getByTestId('expr-preview-value').textContent()).resolves.toBe('15');
      await expect(page.getByTestId('expr-preview-type').textContent()).resolves.toBe('number');
    } finally {
      await page.close();
    }
  });

  it('shows a preview equal to the core evaluator for a range of expressions', async () => {
    const page = await open();
    try {
      const corpus: Expr[] = [
        { path: 'customer.name' },
        { fn: 'add', args: [{ path: 'total' }, 1] },
        { fn: 'if', args: [{ path: 'flag' }, 'yes', 'no'] },
        { path: 'missing', fallback: 'n/a' },
        { fn: 'format', args: ['currency', { path: 'total' }, 'USD'] },
        { fn: 'concat', args: ['Hello ', { path: 'customer.name' }] },
        { fn: 'sum', args: [{ path: 'items' }], of: { path: 'price' } },
        { fn: 'count', args: [{ path: 'items' }] },
      ];
      for (const expr of corpus) {
        await setValue(page, expr);
        await page.getByTestId('expr-preview-value').waitFor();
        const shown = await page.getByTestId('expr-preview-value').textContent();
        const want = expected(expr);
        expect(shown, JSON.stringify(expr)).toBe(
          want === undefined ? 'undefined' : JSON.stringify(want),
        );
      }
    } finally {
      await page.close();
    }
  });

  it('refuses an invalid expression from the JSON tab and keeps the template', async () => {
    const page = await open();
    try {
      const before = await valueOf(page);
      await page.getByRole('button', { name: 'Edit as JSON' }).click();
      const area = page.getByLabel('value: JSON', { exact: true });
      await area.fill('{"fn":"nope","args":[]}');
      await page.getByRole('button', { name: 'Apply JSON' }).click();
      await expect(page.locator('.dsd-expr [role="alert"]').textContent()).resolves.toContain(
        'Change refused',
      );
      expect(await valueOf(page)).toEqual(before);
      await area.fill('{"fn":"sub","args":[1,2]}');
      await page.getByRole('button', { name: 'Apply JSON' }).click();
      expect(await valueOf(page)).toEqual({ fn: 'sub', args: [1, 2] });
    } finally {
      await page.close();
    }
  });

  it('enforces the arity of a function in the controls', async () => {
    const page = await open();
    try {
      await setValue(page, { fn: 'sub', args: [1, 2] });
      await expect(
        page.getByRole('button', { name: 'value: Add argument' }).isDisabled(),
      ).resolves.toBe(true);
      await expect(
        page.getByRole('button', { name: 'value: Remove argument 1' }).isDisabled(),
      ).resolves.toBe(true);
      await setValue(page, { fn: 'add', args: [1, 2] });
      await page.getByRole('button', { name: 'value: Add argument' }).click();
      expect(await valueOf(page)).toEqual({ fn: 'add', args: [1, 2, null] });
    } finally {
      await page.close();
    }
  });

  it('coalesces typing in a fixed value into one undo step', async () => {
    const page = await open();
    try {
      const field = page.getByLabel('value: Text', { exact: true });
      await field.click();
      await page.keyboard.type('Hello world');
      expect(await valueOf(page)).toBe('xHello world');
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await valueOf(page)).toBe('x');
    } finally {
      await page.close();
    }
  });

  it('is operable with the keyboard alone, including the path suggestions', async () => {
    const page = await open();
    try {
      const kind = page.getByLabel('value: Value kind', { exact: true });
      await kind.focus();
      await page.keyboard.press('ArrowDown');
      expect(await valueOf(page)).toEqual({ path: expect.any(String) });
      const combo = page.getByRole('combobox', { name: 'value: Data path' });
      await combo.focus();
      await page.keyboard.press('Control+a');
      await page.keyboard.type('name');
      await expect(combo.getAttribute('aria-expanded')).resolves.toBe('true');
      await page.keyboard.press('Enter');
      expect(await valueOf(page)).toEqual({ path: 'customer.name' });
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toBe('Ada');
    } finally {
      await page.close();
    }
  });

  it('warns about a path that is not in the schema and supports a fallback', async () => {
    const page = await open();
    try {
      await setValue(page, { path: 'custmer.name' });
      await expect(page.getByText('Not in the data schema').count()).resolves.toBeGreaterThan(0);
      await page.getByLabel('value: Use a fallback', { exact: true }).check();
      expect(await valueOf(page)).toEqual({ path: 'custmer.name', fallback: '' });
      await page.getByLabel('value Fallback value: Text', { exact: true }).fill('n/a');
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toBe('n/a');
      await page.getByLabel('value: Use a fallback', { exact: true }).uncheck();
      expect(await valueOf(page)).toEqual({ path: 'custmer.name' });
    } finally {
      await page.close();
    }
  });

  it('wraps an expression in a function and removes the function again', async () => {
    const page = await open();
    try {
      await setValue(page, { path: 'customer.name' });
      await page.getByLabel('value: Wrap in function', { exact: true }).selectOption('upper');
      expect(await valueOf(page)).toEqual({ fn: 'upper', args: [{ path: 'customer.name' }] });
      await expect(page.getByTestId('expr-preview-text').textContent()).resolves.toBe('ADA');
      await page.getByRole('button', { name: 'value: Remove function' }).click();
      expect(await valueOf(page)).toEqual({ path: 'customer.name' });
    } finally {
      await page.close();
    }
  });
});
