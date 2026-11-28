import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDefaultRegistry, validateTemplate } from '../../src/core/index.js';
import { buildCanvasHtml } from '../../src/designer/index.js';
import { loadData, loadTemplate } from '../../src/designer/golden.fixture.js';
import { launch, openGolden, type GoldenName } from './support.js';

const NAMES: readonly GoldenName[] = ['certificate', 'flow-report', 'invoice', 'rtl-statement'];

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
});

describe('canvas in Chromium', () => {
  it.each(NAMES)('hands the frame exactly the renderer output for %s', async (name) => {
    const page = await openGolden(browser, name);
    try {
      const srcdoc = await page.evaluate(() => document.querySelector('iframe')?.srcdoc ?? '');
      const expected = buildCanvasHtml({
        template: validateTemplate(loadTemplate(name), { registry: createDefaultRegistry() })
          .template,
        data: loadData(name),
        target: 'screen',
        registry: createDefaultRegistry(),
      });
      expect(srcdoc).toBe(expected.html);
    } finally {
      await page.close();
    }
  });

  it.each(['certificate', 'invoice', 'flow-report'] as const)(
    'overlay rectangles match element geometry within one pixel for %s',
    async (name) => {
      const page = await openGolden(browser, name);
      try {
        const ids = await page.evaluate(() => {
          const editor = globalThis.__editor;
          return editor === undefined ? [] : [...editor.getState().index.entries.keys()];
        });
        expect(ids.length).toBeGreaterThan(3);
        const checked: string[] = [];
        for (const id of ids) {
          const rendered = await page.evaluate(
            (target) =>
              document
                .querySelector('iframe')
                ?.contentDocument?.querySelector(`[data-ds-id="${target}"]`) !== null,
            id,
          );
          if (!rendered) continue;
          await page.evaluate((target) => {
            globalThis.__editor?.select([target]);
          }, id);
          await page.waitForSelector(`[data-selected="${id}"], [data-testid="frame-editor"]`);
          const result = await page.evaluate((target) => {
            const frame = document.querySelector('iframe');
            const doc = frame?.contentDocument;
            if (frame === null || doc === null || doc === undefined) return undefined;
            const element = doc.querySelector(`[data-ds-id="${target}"]`);
            const overlay =
              document.querySelector(`[data-selected="${target}"]`) ??
              document.querySelector('[data-testid="frame-editor"]');
            if (element === null || overlay === null) return undefined;
            const frameRect = frame.getBoundingClientRect();
            const inner = element.getBoundingClientRect();
            const outer = overlay.getBoundingClientRect();
            return {
              dx: Math.abs(frameRect.left + inner.left - outer.left),
              dy: Math.abs(frameRect.top + inner.top - outer.top),
              dw: Math.abs(inner.width - outer.width),
              dh: Math.abs(inner.height - outer.height),
            };
          }, id);
          if (result === undefined) continue;
          checked.push(id);
          expect(result.dx, `${id} left`).toBeLessThanOrEqual(1);
          expect(result.dy, `${id} top`).toBeLessThanOrEqual(1);
          expect(result.dw, `${id} width`).toBeLessThanOrEqual(1);
          expect(result.dh, `${id} height`).toBeLessThanOrEqual(1);
        }
        expect(checked.length).toBeGreaterThan(2);
      } finally {
        await page.close();
      }
    },
  );

  it('re-renders edits without remounting the frame', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      const outcome = await page.evaluate(async () => {
        const frame = document.querySelector('iframe');
        const before = frame?.srcdoc ?? '';
        globalThis.__editor?.execute({
          kind: 'set',
          target: { kind: 'node', id: 'title' },
          path: ['content'],
          value: ['Changed heading'],
        });
        await new Promise((resolve) => setTimeout(resolve, 600));
        const after = document.querySelector('iframe');
        return {
          same: after === frame,
          changed: after?.srcdoc !== before,
          text: after?.contentDocument?.body.textContent.includes('Changed heading') ?? false,
          frames: document.querySelectorAll('iframe').length,
        };
      });
      expect(outcome).toEqual({ same: true, changed: true, text: true, frames: 1 });
    } finally {
      await page.close();
    }
  });

  it('sandboxes the frame: no scripts, restrictive policy, hostile text stays inert', async () => {
    const page = await openGolden(browser, 'certificate');
    try {
      const outcome = await page.evaluate(async () => {
        globalThis.__editor?.execute({
          kind: 'set',
          target: { kind: 'node', id: 'title' },
          path: ['content'],
          value: ['<img src=x onerror="parent.__pwned=1"><script>parent.__pwned=2</script>'],
        });
        await new Promise((resolve) => setTimeout(resolve, 600));
        const frame = document.querySelector('iframe');
        const doc = frame?.contentDocument;
        const pwned: unknown = Reflect.get(globalThis, '__pwned');
        return {
          sandbox: frame?.getAttribute('sandbox'),
          csp: frame?.getAttribute('csp'),
          pwned,
          injectedImages: doc?.querySelectorAll('img[src="x"]').length,
          injectedScripts: doc?.querySelectorAll('script').length,
        };
      });
      expect(outcome.sandbox).toBe('allow-same-origin');
      expect(outcome.csp).toContain("default-src 'none'");
      expect(outcome.pwned).toBeUndefined();
      expect(outcome.injectedImages).toBe(0);
      expect(outcome.injectedScripts).toBe(0);
    } finally {
      await page.close();
    }
  });

  it('mirrors the page for a right-to-left document', async () => {
    const page = await openGolden(browser, 'rtl-statement', 'rtl');
    try {
      const outcome = await page.evaluate(() => {
        const frame = document.querySelector('iframe');
        const doc = frame?.contentDocument;
        const sheet = doc?.querySelector('.ds-sheet') ?? doc?.body;
        return {
          chrome: document.querySelector('[data-testid="designer"]')?.getAttribute('dir'),
          page:
            sheet === undefined ? '' : (doc?.defaultView?.getComputedStyle(sheet).direction ?? ''),
        };
      });
      expect(outcome.chrome).toBe('rtl');
      expect(outcome.page).toBe('rtl');
    } finally {
      await page.close();
    }
  });
});
