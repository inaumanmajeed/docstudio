import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDefaultRegistry } from '../../src/core/index.js';
import { DEFAULT_NODE_FACTORIES } from '../../src/designer/index.js';
import { loadTemplate } from '../../src/designer/golden.fixture.js';
import { launch, openDesigner, openGolden, pick, type GoldenName } from './support.js';

const GOLDEN: readonly GoldenName[] = ['certificate', 'flow-report', 'invoice', 'rtl-statement'];
const DOMAIN_TERMS = /patient|hospital|invoice|customer|doctor|clinic|prescription|billing/i;

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

function at(value: unknown, ...keys: string[]): unknown {
  let current = value;
  for (const key of keys) {
    if (typeof current !== 'object' || current === null) return undefined;
    current = Reflect.get(current, key);
  }
  return current;
}

async function documentOf(page: Page): Promise<string> {
  return page.evaluate(() => JSON.stringify(globalThis.__editor?.getState().document ?? null));
}

async function layerIds(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[data-layer]:not([data-region])')].flatMap((el) => {
      const id = el.getAttribute('data-layer');
      return id === null ? [] : [id];
    }),
  );
}

async function entryIds(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(globalThis.__editor?.getState().index.entries.keys() ?? [])]);
}

describe('layers and toolbox', () => {
  it.each(GOLDEN)(
    'keeps the layer tree equal to the template through edits for %s',
    async (name) => {
      const page = await openGolden(browser, name);
      try {
        expect((await layerIds(page)).sort()).toEqual((await entryIds(page)).sort());
        await page.evaluate(() => {
          globalThis.__editor?.execute({
            kind: 'insertType',
            container: { kind: 'body' },
            type: 'text',
          });
        });
        expect((await layerIds(page)).sort()).toEqual((await entryIds(page)).sort());
        await page.evaluate(() => globalThis.__editor?.undo());
        expect((await layerIds(page)).sort()).toEqual((await entryIds(page)).sort());
        await page.evaluate(() => globalThis.__editor?.redo());
        expect((await layerIds(page)).sort()).toEqual((await entryIds(page)).sort());
      } finally {
        await page.close();
      }
    },
  );

  it('lists every registered definition in the toolbox', async () => {
    const NOT_IN_TOOLBOX = ['slot', 'fieldList', 'checkbox', 'icon'];
    const registered = createDefaultRegistry()
      .types()
      .filter((type) => !NOT_IN_TOOLBOX.includes(type))
      .sort();
    const withFactory = registered.filter((type) => Object.hasOwn(DEFAULT_NODE_FACTORIES, type));
    expect(withFactory).toEqual(registered);
    expect(NOT_IN_TOOLBOX.some((type) => Object.hasOwn(DEFAULT_NODE_FACTORIES, type))).toBe(false);
    const page = await openGolden(browser, 'flow-report');
    try {
      const tools = await page.evaluate(() =>
        [...document.querySelectorAll('[data-tool]')].flatMap((el) => {
          const type = el.getAttribute('data-tool');
          return type === null ? [] : [type];
        }),
      );
      expect(tools.sort()).toEqual(registered);
    } finally {
      await page.close();
    }
  });

  it('uses no domain terms in any label of the editor chrome', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['title']);
      });
      const labels = await page.evaluate(() => {
        const collected: string[] = [];
        const roots = document.querySelectorAll(
          '.dsd-toolbar, [aria-label="Toolbox"], [role="tablist"], .dsd-panel h2, .dsd-panel h3, .dsd-field label, .dsd-btn',
        );
        for (const root of roots) {
          collected.push(root.textContent);
          for (const el of root.querySelectorAll('[aria-label]')) {
            collected.push(el.getAttribute('aria-label') ?? '');
          }
        }
        return collected;
      });
      expect(labels.filter((label) => DOMAIN_TERMS.test(label))).toEqual([]);
    } finally {
      await page.close();
    }
  });
});

describe.each(['ltr', 'rtl'] as const)('resizable panels with %s chrome', (direction) => {
  it('resizes both side panels with the keyboard within bounds', async () => {
    const page = await openGolden(browser, 'flow-report', direction);
    try {
      const layers = page.getByRole('separator', { name: 'Resize layers panel' });
      const inspector = page.getByRole('separator', { name: 'Resize inspector panel' });
      const widthOf = async (name: 'layers' | 'inspector'): Promise<number> =>
        page.evaluate((which) => {
          const sides = document.querySelectorAll('.dsd-side');
          const side = which === 'layers' ? sides[0] : sides[1];
          return side === undefined ? 0 : side.getBoundingClientRect().width;
        }, name);
      const startLayers = await widthOf('layers');
      const startInspector = await widthOf('inspector');
      await layers.focus();
      await page.keyboard.press(direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft');
      const grownLayers = await widthOf('layers');
      expect(grownLayers).toBeGreaterThan(startLayers);
      await page.keyboard.press(direction === 'ltr' ? 'ArrowLeft' : 'ArrowRight');
      expect(Math.abs((await widthOf('layers')) - startLayers)).toBeLessThanOrEqual(1);
      await inspector.focus();
      await page.keyboard.press(direction === 'ltr' ? 'ArrowLeft' : 'ArrowRight');
      expect(await widthOf('inspector')).toBeGreaterThan(startInspector);
      await layers.focus();
      await page.keyboard.press('End');
      await expect(layers.getAttribute('aria-valuenow')).resolves.toBe(
        await layers.getAttribute('aria-valuemax'),
      );
      await page.keyboard.press('Home');
      await expect(layers.getAttribute('aria-valuenow')).resolves.toBe(
        await layers.getAttribute('aria-valuemin'),
      );
    } finally {
      await page.close();
    }
  });

  it('resizes a side panel by dragging the separator', async () => {
    const page = await openGolden(browser, 'flow-report', direction);
    try {
      const layers = page.getByRole('separator', { name: 'Resize layers panel' });
      const box = await layers.boundingBox();
      if (box === null) throw new Error('no separator');
      const before = Number(await layers.getAttribute('aria-valuenow'));
      const sign = direction === 'ltr' ? 1 : -1;
      await page.mouse.move(box.x + box.width / 2, box.y + 100);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + sign * 60, box.y + 100, { steps: 6 });
      await page.mouse.up();
      expect(Number(await layers.getAttribute('aria-valuenow'))).toBeGreaterThan(before);
    } finally {
      await page.close();
    }
  });
});

describe('inspector', () => {
  it('generates a panel with fields for every built-in node kind', async () => {
    const page = await openGolden(browser, 'flow-report');
    try {
      const outcomes = await page.evaluate(async () => {
        const editor = globalThis.__editor;
        const results: { type: string; fields: number; refused: boolean }[] = [];
        const types = [...document.querySelectorAll('[data-tool]')].flatMap((el) => {
          const type = el.getAttribute('data-tool');
          return type === null ? [] : [type];
        });
        for (const type of types) {
          const before = new Set(editor?.getState().index.entries.keys());
          const result = editor?.execute({
            kind: 'insertType',
            container: { kind: 'body' },
            type,
          });
          if (result === undefined || !result.ok) {
            results.push({ type, fields: 0, refused: true });
            continue;
          }
          const added = [...(editor?.getState().index.entries.keys() ?? [])].find(
            (id) => !before.has(id),
          );
          if (added !== undefined) editor?.select([added]);
          await new Promise((resolve) => setTimeout(resolve, 50));
          results.push({
            type,
            fields: document.querySelectorAll('.dsd-field').length,
            refused: false,
          });
        }
        return results;
      });
      expect(outcomes.length).toBeGreaterThan(5);
      const refused = outcomes.filter((o) => o.refused).map((o) => o.type);
      expect(refused).toEqual([]);
      const empty = outcomes.filter((o) => o.fields < 2).map((o) => o.type);
      expect(empty).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('refuses an invalid value with a message and leaves the template unchanged', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['qr']);
      });
      const before = await documentOf(page);
      const field = page.getByLabel('Size', { exact: true });
      await field.fill('not a number');
      await expect(page.locator('.dsd-field [role="alert"]').count()).resolves.toBeGreaterThan(0);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('coalesces typing into one undo step', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['title']);
      });
      const before = await documentOf(page);
      await page.getByRole('button', { name: 'Advanced', exact: true }).click();
      const field = page.getByLabel('Name', { exact: true });
      await field.click();
      await page.keyboard.type('Heading text');
      expect(await documentOf(page)).not.toBe(before);
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('edits page settings and region heights as undoable commands', async () => {
    const page = await openGolden(browser, 'invoice');
    try {
      const before = await documentOf(page);
      const header = page.getByLabel('Header height', { exact: true });
      await expect(header.inputValue()).resolves.toBe('15');
      await header.fill('20');
      const edited = await documentOf(page);
      expect(at(JSON.parse(edited), 'page', 'header', 'height')).toBe(20);
      await header.fill('-5');
      expect(await documentOf(page)).toBe(edited);
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(before);
      await pick(page, 'Orientation', 'landscape');
      expect(at(JSON.parse(await documentOf(page)), 'config', 'page', 'orientation')).toBe(
        'landscape',
      );
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('does not run editor shortcuts while typing in a field', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['title']);
      });
      const before = await entryIds(page);
      await page.getByRole('button', { name: 'Advanced', exact: true }).click();
      const field = page.getByLabel('Name', { exact: true });
      await field.click();
      await page.keyboard.type('abc');
      await page.keyboard.press('Backspace');
      await page.keyboard.press('Backspace');
      await page.keyboard.press('Delete');
      await page.keyboard.press('Control+d');
      expect(await entryIds(page)).toEqual(before);
    } finally {
      await page.close();
    }
  });

  it('offers only schema-defined style properties and no free-form style text', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['title']);
      });
      const labels = await page.evaluate(() =>
        [...document.querySelectorAll('.dsd-field label')].map((el) => el.textContent),
      );
      expect(labels).toContain('Size');
      expect(labels.filter((label) => /css|cssText|url|expression|raw/i.test(label))).toEqual([]);
    } finally {
      await page.close();
    }
  });
});

describe('JSON view and diagnostics', () => {
  async function openJson(page: Page): Promise<void> {
    await page.getByRole('tab', { name: 'JSON' }).click();
  }

  it.each(GOLDEN)('round trips the reference document %s without change', async (name) => {
    const page = await openGolden(browser, name);
    try {
      await openJson(page);
      const text = await page.locator('textarea.dsd-json').inputValue();
      expect(JSON.parse(text)).toEqual(loadTemplate(name));
      await expect(page.getByRole('button', { name: 'Apply' }).isDisabled()).resolves.toBe(true);
    } finally {
      await page.close();
    }
  });

  it('never applies invalid JSON or an invalid template', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await openJson(page);
      const before = await documentOf(page);
      const area = page.locator('textarea.dsd-json');
      await area.fill('{ not json');
      await page.getByRole('button', { name: 'Apply' }).click();
      expect(await documentOf(page)).toBe(before);
      await expect(page.getByText('The JSON is not valid').count()).resolves.toBeGreaterThan(0);
      const broken = JSON.stringify({ ...JSON.parse(before), body: [{ id: 'x', type: 'nope' }] });
      await area.fill(broken);
      await page.getByRole('button', { name: 'Apply' }).click();
      expect(await documentOf(page)).toBe(before);
      await expect(page.getByText('Change refused').count()).resolves.toBeGreaterThan(0);
    } finally {
      await page.close();
    }
  });

  it('applies a valid edit as one undoable patch', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      await openJson(page);
      const before = await documentOf(page);
      const edited = before.replace('Certificate of Completion', 'Edited in JSON');
      expect(edited).not.toBe(before);
      await page.locator('textarea.dsd-json').fill(JSON.stringify(JSON.parse(edited), null, 2));
      await page.getByRole('button', { name: 'Apply' }).click();
      expect(await documentOf(page)).toContain('Edited in JSON');
      expect(await page.evaluate(() => globalThis.__editor?.undo() ?? false)).toBe(true);
      expect(await documentOf(page)).toBe(before);
    } finally {
      await page.close();
    }
  });

  it('maps a diagnostic to the node its JSON pointer belongs to', async () => {
    const template = loadTemplate('certificate');
    if (typeof template !== 'object' || template === null || Array.isArray(template)) {
      throw new TypeError('expected a template object');
    }
    const broken = {
      ...template,
      body: [{ id: 'bad', type: 'text', content: ['x'], style: { fontSize: 'huge' } }],
    };
    const page = await openDesigner(browser, { template: broken, data: {} });
    try {
      await page.getByRole('tab', { name: /Problems/ }).click();
      const problems = await page.locator('section[aria-label="Problems"]').textContent();
      expect(problems).toContain('/body/0/style/fontSize');
      const badge = await page.locator('[data-layer="bad"] .dsd-badge').textContent();
      expect(Number(badge)).toBeGreaterThan(0);
    } finally {
      await page.close();
    }
  });
});
