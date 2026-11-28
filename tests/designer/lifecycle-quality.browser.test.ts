import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner, waitForFrameText } from './support.js';

const NAMED_ROLES = new Set([
  'button',
  'combobox',
  'textbox',
  'tab',
  'checkbox',
  'treeitem',
  'listbox',
]);
const measurements: Record<string, unknown> = {};

function component(name: string, version: string, text: string): unknown {
  return {
    name,
    version,
    template: {
      schemaVersion: '1.0.0',
      body: [
        { id: 'heading', type: 'text', content: [{ path: '$props.title' }] },
        { id: 'note', type: 'text', content: [text] },
        { id: 'main', type: 'slot', slot: 'main' },
      ],
    },
    hash: `hash-${name}-${version}`,
    notes: `notes ${version}`,
    publishedAt: `t-${version}`,
  };
}

const SMALL_LIBRARY = [
  component('card', '1.0.0', 'first'),
  component('card', '1.1.0', 'نص عربي في المكون'),
  component('badge', '1.0.0', 'badge'),
];

const DOCUMENT = {
  schemaVersion: '1.0.0',
  imports: [{ alias: 'card', ref: 'card@1.0.0' }],
  body: [
    { id: 'inst', type: 'component', ref: 'card@1.0.0', props: { title: 'Hi' } },
    { id: 'text', type: 'text', content: ['Hello'] },
  ],
};

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
  const dir = join(
    process.env['DOCSTUDIO_ARTIFACTS_DIR'] ?? join(tmpdir(), 'docstudio-validation-artifacts'),
    'designer',
  );
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'lifecycle.json'), `${JSON.stringify(measurements, null, 2)}\n`);
});

async function unnamed(page: Page): Promise<string[]> {
  const session = await page.context().newCDPSession(page);
  const result = await session.send('Accessibility.getFullAXTree');
  return result.nodes.flatMap((node) => {
    const role = typeof node.role?.value === 'string' ? node.role.value : '';
    const name = typeof node.name?.value === 'string' ? node.name.value : '';
    return !node.ignored && NAMED_ROLES.has(role) && name.trim() === '' ? [role] : [];
  });
}

describe.each(['ltr', 'rtl'] as const)(
  'library and lifecycle panels with %s chrome',
  (direction) => {
    it('names every control, avoids duplicate ids and keeps contrast', async () => {
      const page = await openDesigner(browser, {
        template: DOCUMENT,
        data: {},
        library: SMALL_LIBRARY,
        direction,
        migrations: [{ from: '0.9.0', to: '1.0.0', add: {} }],
      });
      try {
        const problems: string[] = [];
        await page.getByRole('tab', { name: 'Library' }).click();
        problems.push(...(await unnamed(page)).map((role) => `library:${role}`));
        await page.getByRole('button', { name: 'Used by card@1.0.0', exact: true }).click();
        await page.getByRole('button', { name: 'View card 1.1.0', exact: true }).click();
        await page.getByLabel('card Target version', { exact: true }).selectOption('1.1.0');
        await page.getByRole('button', { name: 'Preview impact card@1.0.0', exact: true }).click();
        problems.push(...(await unnamed(page)).map((role) => `library-open:${role}`));
        await page.getByRole('tab', { name: 'Inspector' }).click();
        await page.evaluate(() => {
          globalThis.__editor?.select(['inst']);
        });
        problems.push(...(await unnamed(page)).map((role) => `instance:${role}`));
        const duplicates = await page.evaluate(() => {
          const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
          return ids.filter((id, index) => ids.indexOf(id) !== index);
        });
        expect(problems).toEqual([]);
        expect(duplicates).toEqual([]);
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

    it('operates the library by keyboard with visible focus and announces results', async () => {
      const page = await openDesigner(browser, {
        template: DOCUMENT,
        data: {},
        library: SMALL_LIBRARY,
        direction,
      });
      try {
        await page.getByRole('tab', { name: 'Library' }).click();
        const hidden: string[] = [];
        const seen = new Set<string>();
        await page.getByLabel('Search components', { exact: true }).focus();
        for (let i = 0; i < 30; i += 1) {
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
        expect(seen.size).toBeGreaterThan(10);
        expect(hidden).toEqual([]);
        await page.getByRole('button', { name: 'Insert badge', exact: true }).focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('.dsd-live').textContent()).resolves.toContain(
          'Inserted: badge@1.0.0',
        );
      } finally {
        await page.close();
      }
    });
  },
);

describe('right to left with Arabic component text', () => {
  it('previews an expanded Arabic component, shows slot regions and publishes in right to left chrome', async () => {
    const page = await openDesigner(browser, {
      template: {
        ...DOCUMENT,
        imports: [{ alias: 'card', ref: 'card@1.1.0' }],
        body: [{ id: 'inst', type: 'component', ref: 'card@1.1.0', props: { title: 'عنوان' } }],
      },
      data: {},
      library: SMALL_LIBRARY,
      direction: 'rtl',
    });
    try {
      await waitForFrameText(page, 'نص عربي في المكون');
      await waitForFrameText(page, 'عنوان');
      await page.getByRole('tab', { name: 'Library' }).click();
      await expect(page.locator('[data-layer="inst::slot:main"]').count()).resolves.toBe(1);
      await expect(page.getByTestId('designer').getAttribute('dir')).resolves.toBe('rtl');
      await expect(page.getByLabel('Component name', { exact: true }).isDisabled()).resolves.toBe(
        true,
      );
    } finally {
      await page.close();
    }
  });
});

describe('performance of the lifecycle editors', () => {
  it(
    'keeps a 200 component, 2,000 version library and 100 instances responsive',
    { timeout: 240_000, retry: 2 },
    async () => {
      const library: unknown[] = [];
      for (let c = 0; c < 200; c += 1) {
        for (let v = 0; v < 10; v += 1)
          library.push(
            component(`comp${String(c)}`, `1.${String(v)}.0`, `c${String(c)}v${String(v)}`),
          );
      }
      const catalog = Array.from({ length: 500 }, (_, i) => ({
        id: `tpl${String(i)}`,
        kind: 'template',
        template: {
          schemaVersion: '1.0.0',
          body: [{ id: 'x', type: 'component', ref: `comp${String(i % 200)}@1.0.0` }],
        },
      }));
      const instances = Array.from({ length: 100 }, (_, i) => ({
        id: `i${String(i)}`,
        type: 'component',
        ref: `comp${String(i % 50)}@1.0.0`,
        props: { title: `T${String(i)}` },
      }));
      const imports = Array.from({ length: 50 }, (_, i) => ({
        alias: `c${String(i)}`,
        ref: `comp${String(i)}@1.0.0`,
      }));
      const start = Date.now();
      const page = await openDesigner(browser, {
        template: { schemaVersion: '1.0.0', imports, body: instances },
        data: {},
        library,
        catalog,
      });
      try {
        const loadMs = Date.now() - start;
        const tabStart = Date.now();
        await page.getByRole('tab', { name: 'Library' }).click();
        await page.locator('[data-component="comp199"]').waitFor();
        const tabMs = Date.now() - tabStart;
        const usedStart = Date.now();
        await page
          .locator('[data-component="comp0"]')
          .getByRole('button', { name: 'Used by comp0@1.0.0', exact: true })
          .click();
        await page.getByTestId('dependents').waitFor();
        const usedMs = Date.now() - usedStart;
        const impactStart = Date.now();
        await page.getByLabel('comp0 Target version', { exact: true }).selectOption('1.5.0');
        await page.getByRole('button', { name: 'Preview impact comp0@1.0.0', exact: true }).click();
        await page.getByTestId('impact').waitFor();
        const impactMs = Date.now() - impactStart;
        const upgradeStart = Date.now();
        await page.getByRole('button', { name: 'Upgrade all to latest', exact: true }).click();
        await expect
          .poll(
            () =>
              page.evaluate(() =>
                JSON.stringify(globalThis.__editor?.getState().document).includes('comp0@1.9.0'),
              ),
            { timeout: 60_000 },
          )
          .toBe(true);
        const upgradeMs = Date.now() - upgradeStart;
        measurements['library'] = {
          components: 200,
          versions: 2000,
          instances: 100,
          loadMs,
          tabMs,
          usedMs,
          impactMs,
          upgradeMs,
        };
        expect(loadMs).toBeLessThan(10_000);
        expect(tabMs).toBeLessThan(3_000);
        expect(usedMs).toBeLessThan(3_000);
        expect(impactMs).toBeLessThan(3_000);
        expect(upgradeMs).toBeLessThan(5_000);
      } finally {
        await page.close();
      }
    },
  );
});
