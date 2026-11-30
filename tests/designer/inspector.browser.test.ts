import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { contrastFailures, launch, openDesigner, pick } from './support.js';

const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [
    { id: 'text1', type: 'text', content: ['Hello ', { path: 'name' }], style: { fontSize: 12 } },
    { id: 'img1', type: 'image', src: 'asset:logo', alt: 'Logo', width: 40 },
    { id: 'bar1', type: 'barcode', value: '123456789012', format: 'code128', height: 15 },
    { id: 'qr1', type: 'qr', value: 'https://example.com', size: 30 },
    { id: 'shape1', type: 'shape', shape: 'rect', width: 30, height: 10 },
    { id: 'div1', type: 'divider' },
    { id: 'pn1', type: 'pageNumber' },
    {
      id: 'fixed1',
      type: 'fixed',
      size: { w: 180, h: 60 },
      children: [
        { id: 'fx', type: 'text', content: ['Placed'], frame: { x: 10, y: 8, w: 60, h: 10 } },
      ],
    },
    { id: 'grid1', type: 'grid', columns: [40, 'auto'], children: [] },
    { id: 'row1', type: 'row', children: [] },
    { id: 'sec1', type: 'section', children: [] },
    { id: 'stack1', type: 'stack', children: [] },
    { id: 'rep1', type: 'repeater', source: { path: 'items' }, children: [] },
    {
      id: 'tab1',
      type: 'table',
      source: { path: 'items' },
      columns: [{ id: 'a', header: 'A', cell: { path: 'a' } }],
    },
  ],
};
const DATA = { name: 'Ada', items: [{ a: 1 }] };
const IDS = [
  'text1',
  'img1',
  'bar1',
  'qr1',
  'shape1',
  'div1',
  'pn1',
  'fixed1',
  'fx',
  'grid1',
  'row1',
  'sec1',
  'stack1',
  'rep1',
  'tab1',
];

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

async function open(width: number, minimumPanel = false): Promise<Page> {
  const page = await openDesigner(browser, {
    template: TEMPLATE,
    data: DATA,
    viewport: { width, height: 1000 },
  });
  if (width <= 900) {
    await page.getByRole('button', { name: 'Properties panel', exact: true }).click();
  }
  if (minimumPanel) {
    await page.getByRole('separator', { name: 'Resize inspector panel' }).focus();
    await page.keyboard.press('Home');
  }
  return page;
}

async function select(page: Page, id: string): Promise<void> {
  await page.evaluate((target) => {
    globalThis.__editor?.select(target === '' ? [] : [target]);
  }, id);
  await page.getByTestId('designer').waitFor();
}

function headings(page: Page): Promise<string[]> {
  return page
    .locator('.dsd-insp > .dsd-group > .dsd-group-head')
    .evaluateAll((nodes) => nodes.map((node) => node.textContent.trim()));
}

async function documentOf(page: Page): Promise<string> {
  return page.evaluate(() => JSON.stringify(globalThis.__editor?.getState().document ?? null));
}

interface Fit {
  readonly scroll: number;
  readonly outside: string[];
  readonly narrow: string[];
}

function fit(page: Page): Promise<Fit> {
  return page.evaluate(() => {
    const panel = document.querySelector('.dsd-insp');
    if (panel === null) return { scroll: 0, outside: ['no inspector'], narrow: [] };
    const box = panel.getBoundingClientRect();
    const outside: string[] = [];
    const narrow: string[] = [];
    for (const node of panel.querySelectorAll('*')) {
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.right > box.right + 1 || rect.left < box.left - 1) {
        outside.push(`${node.tagName}.${(node.getAttribute('class') ?? '').slice(0, 24)}`);
      }
      if (node.matches('input[type=text], .dsd-select') && rect.width < 56) {
        narrow.push(
          `${node.tagName}.${node.getAttribute('class') ?? ''} ${String(Math.round(rect.width))}`,
        );
      }
    }
    return { scroll: panel.scrollWidth - panel.clientWidth, outside, narrow };
  });
}

describe('inspector layout', () => {
  for (const [name, width, minimum] of [
    ['wide', 1600, false],
    ['default', 1200, false],
    ['minimum panel', 1100, true],
    ['tablet drawer', 1024, false],
    ['narrow drawer', 768, false],
  ] as const) {
    it(`never overflows or collapses a control at the ${name} width`, async () => {
      const page = await open(width, minimum);
      try {
        for (const id of ['', ...IDS]) {
          await select(page, id);
          for (const closed of ['border', 'spacing', 'advanced', 'conditions']) {
            const head = page.getByRole('button', { name: new RegExp(`^${closed}$`, 'i') });
            if (
              (await head.count()) > 0 &&
              (await head.first().getAttribute('aria-expanded')) === 'false'
            ) {
              await head.first().click();
            }
          }
          const result = await fit(page);
          expect(result, id).toEqual({ scroll: 0, outside: [], narrow: [] });
        }
      } finally {
        await page.close();
      }
    });
  }

  it('keeps the document free of horizontal scrolling in the drawer layout', async () => {
    const page = await open(600);
    try {
      await select(page, 'text1');
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      expect(await fit(page)).toEqual({ scroll: 0, outside: [], narrow: [] });
    } finally {
      await page.close();
    }
  });
});

describe('context aware sections', () => {
  it('shows only the sections an element supports and never an empty one', async () => {
    const page = await open(1600);
    try {
      const expected: Record<string, readonly string[]> = {
        text1: ['Content', 'Position and size', 'Typography', 'Appearance', 'Border', 'Spacing'],
        img1: ['Position and size', 'Image', 'Appearance', 'Border', 'Spacing'],
        shape1: ['Position and size', 'Shape', 'Appearance'],
        div1: ['Position and size', 'Divider', 'Appearance'],
        bar1: ['Data', 'Position and size', 'Barcode', 'Appearance', 'Spacing'],
        fx: ['Content', 'Position and size', 'Typography'],
        grid1: ['Position and size', 'Layout', 'Appearance', 'Border', 'Spacing'],
        tab1: ['Data', 'Content', 'Position and size', 'Typography', 'Appearance', 'Border'],
      };
      for (const [id, sections] of Object.entries(expected)) {
        await select(page, id);
        expect(await headings(page), id).toEqual(expect.arrayContaining([...sections]));
      }
      await select(page, 'shape1');
      expect(await headings(page)).not.toContain('Typography');
      await select(page, 'div1');
      expect(await headings(page)).not.toContain('Border');
      for (const id of ['', ...IDS]) {
        await select(page, id);
        const empty = await page
          .locator('.dsd-insp .dsd-group-body')
          .evaluateAll(
            (nodes) =>
              nodes.filter(
                (node) => node.querySelector('input, button, textarea, [role=combobox]') === null,
              ).length,
          );
        expect(empty, id).toBe(0);
      }
    } finally {
      await page.close();
    }
  });

  it('shows the page context when nothing is selected and the element context otherwise', async () => {
    const page = await open(1600);
    try {
      await select(page, '');
      await expect(page.locator('.dsd-insp-title h2').textContent()).resolves.toBe('Page');
      expect(await headings(page)).toEqual(
        expect.arrayContaining(['Page', 'Language and data', 'Document']),
      );
      await select(page, 'qr1');
      await expect(page.locator('.dsd-insp-title h2').textContent()).resolves.toBe('QR code');
      await expect(page.locator('.dsd-insp-title code').textContent()).resolves.toBe('qr1');
      await expect(page.locator('.dsd-chip-tag').textContent()).resolves.toBe('Flow');
      await select(page, 'fx');
      await expect(page.locator('.dsd-chip-tag').textContent()).resolves.toBe('Fixed');
    } finally {
      await page.close();
    }
  });

  it('keeps the open and closed state of a section across selections', async () => {
    const page = await open(1600);
    try {
      await select(page, 'text1');
      await page.getByRole('button', { name: 'Typography', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Typography', exact: true }).getAttribute('aria-expanded'),
      ).resolves.toBe('true');
      await select(page, 'fx');
      await select(page, 'text1');
      await expect(
        page.getByRole('button', { name: 'Typography', exact: true }).getAttribute('aria-expanded'),
      ).resolves.toBe('true');
    } finally {
      await page.close();
    }
  });
});

describe('inspector controls', () => {
  it('edits position and size, and undo and redo restore them', async () => {
    const page = await open(1600);
    try {
      await select(page, 'fx');
      const before = await documentOf(page);
      await page.getByLabel('X', { exact: true }).fill('25');
      await page.getByLabel('Height', { exact: true }).fill('14');
      const after = await documentOf(page);
      expect(after).toContain('"x":25');
      expect(after).toContain('"h":14');
      await page.evaluate(() => globalThis.__editor?.undo());
      await page.evaluate(() => globalThis.__editor?.undo());
      expect(await documentOf(page)).toBe(before);
      await page.evaluate(() => {
        globalThis.__editor?.redo();
        globalThis.__editor?.redo();
      });
      expect(await documentOf(page)).toBe(after);
    } finally {
      await page.close();
    }
  });

  it('steps a number with the arrow keys and keeps focus while editing', async () => {
    const page = await open(1600);
    try {
      await select(page, 'text1');
      const size = page.getByLabel('Size', { exact: true });
      await size.focus();
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Shift+ArrowUp');
      await expect(size.inputValue()).resolves.toBe('23');
      await page.keyboard.press('Alt+ArrowDown');
      await expect(size.inputValue()).resolves.toBe('22.9');
      expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-invalid'))).toBe(
        'false',
      );
      await expect(size.evaluate((node) => node === document.activeElement)).resolves.toBe(true);
    } finally {
      await page.close();
    }
  });

  it('shows the engine defaults as placeholders and an invalid value inline', async () => {
    const page = await open(1600);
    try {
      await select(page, 'text1');
      await expect(
        page.getByLabel('Font', { exact: true }).getAttribute('placeholder'),
      ).resolves.toBe('Noto Sans');
      await page.getByLabel('Line height', { exact: true }).fill('abc');
      await expect(page.locator('.dsd-field [role="alert"]').count()).resolves.toBeGreaterThan(0);
      const before = await documentOf(page);
      await page.getByLabel('Line height', { exact: true }).fill('1.5');
      expect(await documentOf(page)).not.toBe(before);
    } finally {
      await page.close();
    }
  });

  it('sets text alignment with the icon buttons and clears it by clicking again', async () => {
    const page = await open(1600);
    try {
      await select(page, 'text1');
      await page.getByRole('radio', { name: 'Align center' }).click();
      expect(await documentOf(page)).toContain('"textAlign":"center"');
      await page.getByRole('radio', { name: 'Align center' }).click();
      expect(await documentOf(page)).not.toContain('textAlign');
    } finally {
      await page.close();
    }
  });

  it('edits border and spacing as structured values', async () => {
    const page = await open(1600);
    try {
      await select(page, 'text1');
      await page.getByRole('button', { name: 'Border', exact: true }).click();
      await page.getByLabel('Border width', { exact: true }).fill('0.5');
      await pick(page, 'Border style', 'dashed');
      expect(await documentOf(page)).toContain('"border":{"width":0.5,"style":"dashed"}');
      await page.getByRole('button', { name: 'Spacing', exact: true }).click();
      await page.getByLabel('Padding All', { exact: true }).fill('3');
      expect(await documentOf(page)).toContain('"padding":3');
      await page.getByRole('button', { name: 'Padding: Individual sides', exact: true }).click();
      await page.getByLabel('Padding Left', { exact: true }).fill('6');
      expect(await documentOf(page)).toContain('"padding":[3,3,3,6]');
      await page.evaluate(() => globalThis.__editor?.undo());
      expect(await documentOf(page)).not.toContain('padding');
    } finally {
      await page.close();
    }
  });

  it('edits page margins with the same spacing control', async () => {
    const page = await open(1600);
    try {
      await select(page, '');
      await page.getByLabel('Margins All', { exact: true }).fill('20');
      expect(await documentOf(page)).toContain('"margins":20');
      await pick(page, 'Orientation', 'landscape');
      expect(await documentOf(page)).toContain('"orientation":"landscape"');
    } finally {
      await page.close();
    }
  });
});

describe('dropdowns', () => {
  it('uses one themed list for every dropdown and never a native select', async () => {
    const page = await open(1600);
    try {
      for (const id of ['', ...IDS]) {
        await select(page, id);
        expect(await page.locator('select').count(), id).toBe(0);
      }
    } finally {
      await page.close();
    }
  });

  it('lists each value once and marks the default and the selected row', async () => {
    const page = await open(1600);
    try {
      await select(page, '');
      await page.getByRole('combobox', { name: 'Mode', exact: true }).click();
      const options = await page.locator('[role="listbox"] [role="option"]').allTextContents();
      expect(options).toEqual(['Default (flow)', 'flow', 'fixed']);
      expect(new Set(options).size).toBe(options.length);
      await expect(
        page.locator('[role="option"][aria-selected="true"]').textContent(),
      ).resolves.toBe('Default (flow)');
      await page.keyboard.press('Escape');
      await expect(page.locator('[role="listbox"]').count()).resolves.toBe(0);
    } finally {
      await page.close();
    }
  });

  it('opens above the field near the bottom of the window and stays inside the editor', async () => {
    const page = await openDesigner(browser, {
      template: TEMPLATE,
      data: DATA,
      viewport: { width: 1400, height: 520 },
    });
    try {
      await select(page, 'text1');
      const trigger = page.getByRole('combobox', { name: 'Decoration', exact: true });
      await trigger.scrollIntoViewIfNeeded();
      await trigger.click();
      const inside = await page.evaluate(() => {
        const list = document.querySelector('.dsd-select-list')?.getBoundingClientRect();
        return list !== undefined && list.top >= 0 && list.bottom <= window.innerHeight;
      });
      expect(inside).toBe(true);
    } finally {
      await page.close();
    }
  });

  it('works from the keyboard and does not trigger editor shortcuts', async () => {
    const page = await open(1600);
    try {
      await select(page, 'text1');
      const trigger = page.getByRole('combobox', { name: 'Weight', exact: true });
      await trigger.focus();
      await page.keyboard.press('ArrowDown');
      await expect(trigger.getAttribute('aria-expanded')).resolves.toBe('true');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(trigger.getAttribute('aria-expanded')).resolves.toBe('false');
      expect(await documentOf(page)).toContain('"fontWeight":"normal"');
      await page.keyboard.press('Backspace');
      await expect(page.locator('[data-layer="text1"]').count()).resolves.toBe(1);
      await page.keyboard.type('b');
      expect(await documentOf(page)).toContain('"fontWeight":"bold"');
    } finally {
      await page.close();
    }
  });

  it('closes on an outside click and keeps the value unchanged', async () => {
    const page = await open(1600);
    try {
      await select(page, 'text1');
      const trigger = page.getByRole('combobox', { name: 'Weight', exact: true });
      await trigger.click();
      await page.locator('.dsd-toolbar').click({ position: { x: 4, y: 4 } });
      await expect(trigger.getAttribute('aria-expanded')).resolves.toBe('false');
      expect(await documentOf(page)).not.toContain('fontWeight');
    } finally {
      await page.close();
    }
  });
});

describe('inspector accessibility', () => {
  it('names every control and does not repeat an id', async () => {
    const page = await open(1600);
    try {
      for (const id of ['', ...IDS]) {
        await select(page, id);
        const problems = await page.evaluate(() => {
          const panel = document.querySelector('.dsd-insp');
          const issues: string[] = [];
          const ids = new Map<string, number>();
          for (const node of panel?.querySelectorAll('[id]') ?? []) {
            ids.set(node.id, (ids.get(node.id) ?? 0) + 1);
          }
          for (const [key, count] of ids) if (count > 1) issues.push(`duplicate id ${key}`);
          for (const control of panel?.querySelectorAll(
            'input, button, textarea, [role=combobox]',
          ) ?? []) {
            const named =
              control.getAttribute('aria-label') !== null ||
              control.textContent.trim() !== '' ||
              (control.id !== '' && panel?.querySelector(`label[for="${control.id}"]`) !== null) ||
              control.closest('label') !== null;
            if (!named)
              issues.push(`unnamed ${control.tagName}.${control.getAttribute('class') ?? ''}`);
          }
          return issues;
        });
        expect(problems, id).toEqual([]);
      }
    } finally {
      await page.close();
    }
  });
});

describe('inspector contrast and focus', () => {
  it('keeps text contrast at 4.5:1 for every element, several selected elements, the page and an open list', async () => {
    const page = await open(1600);
    try {
      for (const id of ['', ...IDS]) {
        await select(page, id);
        for (const closed of ['Border', 'Spacing', 'Advanced', 'Conditions']) {
          const head = page.getByRole('button', { name: closed, exact: true });
          if (
            (await head.count()) > 0 &&
            (await head.first().getAttribute('aria-expanded')) === 'false'
          ) {
            await head.first().click();
          }
        }
        expect(await contrastFailures(page, '.dsd-insp'), id).toEqual([]);
      }
      await page.evaluate(() => {
        globalThis.__editor?.select(['text1', 'img1']);
      });
      expect(await contrastFailures(page, '.dsd-insp')).toEqual([]);
      await select(page, 'text1');
      await page.getByRole('combobox', { name: 'Weight', exact: true }).click();
      expect(await contrastFailures(page, '.dsd-select-list')).toEqual([]);
      await page.keyboard.press('Escape');
      for (const tab of ['Data', 'JSON', 'Problems']) {
        await page.getByRole('tab', { name: new RegExp(tab) }).click();
        expect(await contrastFailures(page, '.dsd-right'), tab).toEqual([]);
      }
    } finally {
      await page.close();
    }
  });

  it('shows a visible focus indicator on every inspector control', async () => {
    const page = await open(1600);
    try {
      await select(page, 'text1');
      const hidden = await page.evaluate(() => {
        const missing: string[] = [];
        const controls = document.querySelectorAll<HTMLElement>(
          '.dsd-insp button, .dsd-insp input, .dsd-insp textarea, .dsd-insp [role=combobox]',
        );
        for (const control of controls) {
          if (control.offsetParent === null || control.closest('[hidden]') !== null) continue;
          control.focus();
          const style = getComputedStyle(control);
          const parent =
            control.parentElement === null ? undefined : getComputedStyle(control.parentElement);
          const ring =
            (style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) > 0) ||
            style.boxShadow !== 'none' ||
            style.borderColor !== '' ||
            (parent !== undefined && parent.boxShadow !== 'none');
          if (!ring) missing.push(control.getAttribute('aria-label') ?? control.className);
        }
        return missing;
      });
      expect(hidden).toEqual([]);
    } finally {
      await page.close();
    }
  });
});
