import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openGolden } from './support.js';

const NAMED_ROLES = new Set([
  'button',
  'combobox',
  'textbox',
  'tab',
  'checkbox',
  'radio',
  'slider',
  'spinbutton',
  'switch',
  'menuitem',
  'treeitem',
  'listbox',
  'link',
]);

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

interface AxNode {
  readonly role: string;
  readonly name: string;
  readonly ignored: boolean;
}

async function axTree(page: Page): Promise<AxNode[]> {
  const session = await page.context().newCDPSession(page);
  const result = await session.send('Accessibility.getFullAXTree');
  return result.nodes.map((node) => ({
    role: typeof node.role?.value === 'string' ? node.role.value : '',
    name: typeof node.name?.value === 'string' ? node.name.value : '',
    ignored: node.ignored,
  }));
}

async function openTabs(page: Page, label: string): Promise<void> {
  await page.getByRole('tab', { name: label }).click();
}

describe.each(['ltr', 'rtl'] as const)('accessibility with %s chrome', (direction) => {
  it('gives every interactive control an accessible name in every panel', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['title']);
      });
      const unnamed: string[] = [];
      for (const panel of ['Inspector', 'JSON', 'Problems']) {
        await openTabs(page, panel);
        const nodes = await axTree(page);
        for (const node of nodes) {
          if (!node.ignored && NAMED_ROLES.has(node.role) && node.name.trim() === '') {
            unnamed.push(`${panel}:${node.role}`);
          }
        }
      }
      expect(unnamed).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('exposes landmarks, labelled regions, a labelled frame and a document language', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      const audit = await page.evaluate(() => {
        const unlabeledRegions = [...document.querySelectorAll('section, [role="region"]')]
          .filter((el) => (el.getAttribute('aria-label') ?? '').trim() === '')
          .map((el) => el.className);
        const frame = document.querySelector('iframe');
        const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
        return {
          lang: document.documentElement.lang,
          title: document.title,
          frameTitle: frame?.getAttribute('aria-label') ?? '',
          unlabeledRegions,
          duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
          hasToolbar: document.querySelector('[role="toolbar"][aria-label]') !== null,
          hasTree: document.querySelector('[role="tree"][aria-label]') !== null,
          hasTablist: document.querySelector('[role="tablist"]') !== null,
          liveRegions: document.querySelectorAll('[aria-live]').length,
        };
      });
      expect(audit.lang).not.toBe('');
      expect(audit.title).not.toBe('');
      expect(audit.frameTitle).not.toBe('');
      expect(audit.unlabeledRegions).toEqual([]);
      expect(audit.duplicateIds).toEqual([]);
      expect(audit.hasToolbar).toBe(true);
      expect(audit.hasTree).toBe(true);
      expect(audit.hasTablist).toBe(true);
      expect(audit.liveRegions).toBeGreaterThanOrEqual(1);
    } finally {
      await page.close();
    }
  });

  it('reaches every control by keyboard and shows a visible focus indicator', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      await page.evaluate(() => {
        const editor = globalThis.__editor;
        editor?.execute({
          kind: 'set',
          target: { kind: 'node', id: 'title' },
          path: ['content'],
          value: ['First'],
        });
        editor?.execute({
          kind: 'set',
          target: { kind: 'node', id: 'title' },
          path: ['name'],
          value: 'Heading',
        });
        editor?.undo();
      });
      const seen = new Set<string>();
      const hidden: string[] = [];
      for (let i = 0; i < 60; i += 1) {
        await page.keyboard.press('Tab');
        const state = await page.evaluate(() => {
          const el = document.activeElement;
          if (el === null || el === document.body) return undefined;
          const style = getComputedStyle(el);
          const outlined =
            style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) > 0;
          const shadowed = style.boxShadow !== 'none';
          const label = el.getAttribute('aria-label') ?? el.textContent.trim();
          return {
            key: `${el.tagName}:${el.getAttribute('data-tool') ?? el.getAttribute('data-layer') ?? label}`,
            visible: outlined || shadowed,
          };
        });
        if (state === undefined) continue;
        if (seen.has(state.key)) break;
        seen.add(state.key);
        if (!state.visible) hidden.push(state.key);
      }
      expect(seen.size).toBeGreaterThan(10);
      expect(hidden).toEqual([]);
      for (const required of ['Undo', 'Redo']) {
        expect([...seen].some((key) => key.endsWith(`:${required}`))).toBe(true);
      }
      expect([...seen].some((key) => key.includes('data-tool') || key.startsWith('BUTTON:'))).toBe(
        true,
      );
    } finally {
      await page.close();
    }
  });

  it('operates every command from the keyboard', async () => {
    const page = await openGolden(browser, 'flow-report', direction);
    try {
      const count = (): Promise<number> =>
        page.evaluate(() => globalThis.__editor?.getState().index.entries.size ?? 0);
      const start = await count();
      await page.evaluate(() => {
        globalThis.__editor?.select(['summary']);
      });
      await page.locator('[data-tool="text"]').focus();
      await page.keyboard.press('Enter');
      expect(await count()).toBe(start + 1);
      await page.keyboard.press('Control+z');
      expect(await count()).toBe(start);
      await page.keyboard.press('Control+Shift+z');
      expect(await count()).toBe(start + 1);
      await page.keyboard.press('Control+z');
      await page.locator('[data-layer="h1"]').focus();
      await page.keyboard.press('Enter');
      const selected = await page.evaluate(() => globalThis.__editor?.getState().selection ?? []);
      expect(selected).toEqual(['h1']);
      await page.keyboard.press('Control+d');
      expect(await count()).toBe(start + 1);
      await page.keyboard.press('Control+z');
      await page.keyboard.press('Delete');
      expect(await count()).toBe(start - 1);
    } finally {
      await page.close();
    }
  });

  it('announces a refused drop and the drag lifecycle in live regions', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      const tool = await page.locator('[data-tool="text"]').boundingBox();
      if (tool === null) throw new Error('no tool');
      await page.mouse.move(tool.x + 5, tool.y + 5);
      await page.mouse.down();
      await page.mouse.move(tool.x + 40, tool.y + 40, { steps: 4 });
      await page.mouse.move(2, 2, { steps: 4 });
      await page.mouse.up();
      const regions = await page.evaluate(() =>
        [...document.querySelectorAll('[aria-live]')].map((el) => el.textContent),
      );
      expect(regions.some((text) => text.length > 0)).toBe(true);
    } finally {
      await page.close();
    }
  });

  it('keeps text contrast of the editor chrome at 4.5:1 or better', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      await page.evaluate(() => {
        globalThis.__editor?.select(['title']);
      });
      const failures = await page.evaluate(() => {
        const parse = (value: string): [number, number, number, number] => {
          const match = /rgba?\(([^)]+)\)/.exec(value);
          if (match === null || match[1] === undefined) return [0, 0, 0, 0];
          const parts = match[1].split(',').map((p) => Number.parseFloat(p));
          return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
        };
        const luminance = (c: [number, number, number, number]): number => {
          const channel = (v: number): number => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
        };
        const backgroundOf = (el: Element): [number, number, number, number] => {
          let node: Element | null = el;
          while (node !== null) {
            const c = parse(getComputedStyle(node).backgroundColor);
            if (c[3] > 0.99) return c;
            node = node.parentElement;
          }
          return [255, 255, 255, 1];
        };
        const root = document.querySelector('[data-testid="designer"]');
        const bad: string[] = [];
        if (root === null) return bad;
        for (const el of root.querySelectorAll('*')) {
          if (el.closest('iframe') !== null) continue;
          const own = [...el.childNodes].some(
            (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
          );
          if (!own) continue;
          const style = getComputedStyle(el);
          if (style.visibility === 'hidden' || style.display === 'none') continue;
          const fg = parse(style.color);
          const bg = backgroundOf(el);
          const a = luminance(fg) + 0.05;
          const b = luminance(bg) + 0.05;
          const ratio = Math.max(a, b) / Math.min(a, b);
          const size = Number.parseFloat(style.fontSize);
          const bold = Number.parseInt(style.fontWeight, 10) >= 700;
          const needed = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
          if (ratio < needed) bad.push(`${el.className || el.tagName}: ${ratio.toFixed(2)}`);
        }
        return bad;
      });
      expect(failures).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('respects reduced motion', async () => {
    const page = await openGolden(browser, 'certificate', direction);
    try {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const motion = await page.evaluate(() => {
        const root = document.querySelector('[data-testid="designer"]');
        if (root === null) return ['no root'];
        const moving: string[] = [];
        for (const el of root.querySelectorAll('*')) {
          const style = getComputedStyle(el);
          const transitions = style.transitionDuration
            .split(',')
            .some((d) => Number.parseFloat(d) > 0);
          const animations =
            style.animationName !== 'none' &&
            style.animationDuration.split(',').some((d) => Number.parseFloat(d) > 0);
          if (transitions || animations) moving.push(el.className);
        }
        return moving;
      });
      expect(motion).toEqual([]);
    } finally {
      await page.close();
    }
  });
});
