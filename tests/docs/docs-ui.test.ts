import { mkdtemp, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { contrastFailures } from '../designer/support.js';
import { createExampleHost, type ExampleHost } from '../../examples/host/src/server.js';

let directory: string;
let host: ExampleHost;
let server: Server;
let base: string;
let browser: Browser;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'docstudio-docs-'));
  host = await createExampleHost({ directory });
  server = createServer(host.handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  base = `http://127.0.0.1:${String(typeof address === 'object' && address !== null ? address.port : 0)}`;
  browser = await chromium.launch();
}, 60000);

afterAll(async () => {
  await browser.close();
  await new Promise<void>((resolve) => {
    server.close(() => {
      resolve();
    });
  });
  await host.close();
  await rm(directory, { recursive: true, force: true });
});

async function open(
  path: string,
  width = 1440,
  height = 900,
): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(`${base}${path}`);
  await page.waitForSelector('.dx-article h1');
  return { page, errors };
}

describe('documentation routes', () => {
  it('serves the page, the script and the assets and refuses anything else', async () => {
    const page = await fetch(`${base}/docs`);
    expect(page.status).toBe(200);
    expect(page.headers.get('content-type')).toContain('text/html');
    expect(await page.text()).toContain('/docs.js');
    const nested = await fetch(`${base}/docs/user-guide/guide-text`);
    expect(nested.status).toBe(200);
    const script = await fetch(`${base}/docs.js`);
    expect(script.status).toBe(200);
    expect(script.headers.get('content-type')).toContain('javascript');
    const image = await fetch(`${base}/docs/assets/ui-overview.png`);
    expect(image.status).toBe(200);
    expect(image.headers.get('content-type')).toBe('image/png');
    expect((await fetch(`${base}/docs/assets/..%2Fpackage.json`)).status).toBe(404);
    expect((await fetch(`${base}/docs/assets/missing.png`)).status).toBe(404);
    expect((await fetch(`${base}/docs/assets/x.txt`)).status).toBe(404);
  }, 60000);

  it('links to the documentation from the designer page', async () => {
    const page = await browser.newPage();
    await page.goto(`${base}/`);
    const link = page.getByRole('link', { name: 'Documentation' });
    await link.waitFor();
    expect(await link.getAttribute('href')).toBe('/docs');
    await page.close();
  });
});

describe('documentation center', () => {
  it('shows exactly three primary sections, the first article and no errors', async () => {
    const { page, errors } = await open('/docs');
    expect(await page.locator('.dx-sections a').allTextContents()).toEqual([
      'UI Architecture',
      'User Guide',
      'Developer Docs & API',
    ]);
    expect(await page.locator('.dx-article h1').textContent()).toBe(
      'Designer architecture overview',
    );
    expect(await page.locator('.dx-sections a[aria-current=page]').textContent()).toBe(
      'UI Architecture',
    );
    expect(errors).toEqual([]);
    await page.close();
  });

  it('draws the numbered interface map from the real screenshot and links each region', async () => {
    const { page } = await open('/docs/ui-architecture/ui-overview');
    await page.waitForSelector('.dx-uimap-region');
    expect(await page.locator('.dx-uimap-region').count()).toBeGreaterThanOrEqual(8);
    const loaded = await page
      .locator('.dx-uimap img')
      .evaluate(
        (image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 1000,
      );
    expect(loaded).toBe(true);
    await page.locator('.dx-uimap-region[aria-label="Toolbox"]').click();
    await page.waitForFunction(() => window.location.pathname.endsWith('/ui-toolbox'));
    expect(await page.locator('.dx-article h1').textContent()).toBe('Toolbox');
    await page.close();
  });

  it('switches sections, highlights the current page and shows breadcrumbs', async () => {
    const { page } = await open('/docs');
    await page.getByRole('link', { name: 'User Guide' }).first().click();
    await page.waitForFunction(() => window.location.pathname.startsWith('/docs/user-guide/'));
    expect(await page.locator('.dx-nav h2').textContent()).toBe('User Guide');
    const current = page.locator('.dx-nav a[aria-current=page]');
    expect(await current.count()).toBe(1);
    const crumbs = await page.locator('.dx-crumbs li').allTextContents();
    expect(crumbs[0]).toBe('Docs');
    expect(crumbs[1]).toBe('User Guide');
    expect(crumbs.at(-1)).toBe(await page.locator('.dx-article h1').textContent());
    await page.close();
  });

  it('expands and collapses groups in the tree menu', async () => {
    const { page } = await open('/docs/ui-architecture/ui-canvas');
    const group = page.getByRole('button', { name: 'Left panel', exact: true });
    expect(await group.getAttribute('aria-expanded')).toBe('true');
    await group.click();
    expect(await group.getAttribute('aria-expanded')).toBe('false');
    expect(await page.getByRole('link', { name: 'Toolbox', exact: true }).count()).toBe(0);
    await group.click();
    expect(await page.getByRole('link', { name: 'Toolbox', exact: true }).count()).toBe(1);
    await page.close();
  });

  it('navigates with previous and next links and the browser history', async () => {
    const { page } = await open('/docs/ui-architecture/ui-toolbox');
    await page.locator('.dx-pn a[rel=next]').click();
    await page.waitForFunction(() => window.location.pathname.endsWith('/ui-components'));
    expect(await page.locator('.dx-article h1').textContent()).toBe('Toolbox component reference');
    await page.locator('.dx-pn a[rel=prev]').click();
    await page.waitForFunction(() => window.location.pathname.endsWith('/ui-toolbox'));
    await page.goBack();
    await page.waitForFunction(() => window.location.pathname.endsWith('/ui-components'));
    expect(await page.locator('.dx-article h1').textContent()).toBe('Toolbox component reference');
    await page.goForward();
    await page.waitForFunction(() => window.location.pathname.endsWith('/ui-toolbox'));
    await page.close();
  });

  it('builds a table of contents that scrolls to the section', async () => {
    const { page } = await open('/docs/ui-architecture/ui-components');
    const first = page.locator('.dx-toc a').first();
    const target = (await first.getAttribute('href')) ?? '';
    expect(target.startsWith('#')).toBe(true);
    await page.locator('.dx-toc a', { hasText: 'Table' }).first().click();
    await page.waitForFunction(() => window.scrollY > 100);
    await page.close();
  });

  it('searches titles, API names and content with a keyboard', async () => {
    const { page } = await open('/docs');
    await page.keyboard.press('/');
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe(
      'Search documentation',
    );
    await page.keyboard.type('createEditor');
    await page.waitForSelector('.dx-hit');
    const first = await page.locator('.dx-hit strong').first().textContent();
    expect(first).toBe('createEditor');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.location.pathname.endsWith('/api-designer'));
    expect(page.url()).toContain('#sym-createEditor');
    await page.close();
  });

  it('shows an empty state and clears the search', async () => {
    const { page } = await open('/docs');
    await page.getByLabel('Search documentation').fill('zzzzqqqq');
    await page.waitForSelector('.dx-empty');
    await page.getByRole('button', { name: 'Clear search' }).click();
    expect(await page.locator('.dx-results').count()).toBe(0);
    await page.keyboard.press('Control+k');
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe(
      'Search documentation',
    );
    await page.close();
  });

  it('shows the generated API reference with signatures, parameters and examples', async () => {
    const { page } = await open('/docs/developer/api-core#sym-compile');
    await page.waitForSelector('#sym-compile');
    const section = page.locator('#sym-compile');
    expect(await section.textContent()).toContain(
      'compile(options: CompileOptions): CompileResult',
    );
    expect(await section.locator('table').count()).toBe(1);
    await section.locator('summary', { hasText: 'Example' }).click();
    expect(await section.textContent()).toContain("from 'docstudio/render'");
    expect(await page.locator('.dx-api h2').allTextContents()).toEqual(
      expect.arrayContaining([expect.stringContaining('Functions')]),
    );
    await page.close();
  });

  it('copies a code example', async () => {
    const { page } = await open('/docs/developer/dev-quick-start');
    const context = page.context();
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.locator('.dx-code button', { hasText: 'Copy' }).first().click();
    await page.waitForSelector('.dx-code button:has-text("Copied")');
    await page.close();
  });

  it('shows a not found page for an unknown route', async () => {
    const page = await browser.newPage();
    await page.goto(`${base}/docs/user-guide/does-not-exist`);
    await page.waitForSelector('.dx-article h1');
    expect(await page.locator('.dx-article h1').textContent()).toBe('Page not found');
    await page.close();
  });
});

describe('documentation responsive layout and accessibility', () => {
  it('uses a drawer for the menu on a narrow screen and keeps the page free of horizontal scroll', async () => {
    const { page } = await open('/docs/ui-architecture/ui-components', 390, 844);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    const drawer = page.locator('.dx-side');
    expect(await drawer.evaluate((node) => node.getBoundingClientRect().right <= 0)).toBe(true);
    await page.getByRole('button', { name: 'Toggle navigation' }).click();
    expect(await drawer.evaluate((node) => node.getBoundingClientRect().left >= 0)).toBe(true);
    expect(await page.locator('.dx-sec-m a').count()).toBe(4);
    await page.locator('.dx-nav a', { hasText: 'Toolbox' }).first().click();
    await page.waitForFunction(() => window.location.pathname.endsWith('/ui-toolbox'));
    expect(await drawer.evaluate((node) => node.getBoundingClientRect().right <= 0)).toBe(true);
    await page.close();
  });

  it('hides the table of contents below 1180 pixels and keeps tables scrollable', async () => {
    const { page } = await open('/docs/ui-architecture/ui-components', 1000, 800);
    expect(await page.locator('.dx-toc').isVisible()).toBe(false);
    expect(await page.locator('.dx-table').first().getAttribute('tabindex')).toBe('0');
    await page.close();
  });

  it('is operable from the keyboard with visible focus and landmarks', async () => {
    const { page } = await open('/docs');
    expect(await page.locator('header, nav, main, aside').count()).toBeGreaterThanOrEqual(5);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Skip to content');
    for (let index = 0; index < 8; index += 1) await page.keyboard.press('Tab');
    const focus = await page.evaluate(() => {
      const element = document.activeElement;
      if (element === null) return '';
      const style = getComputedStyle(element);
      return `${style.outlineStyle}${style.outlineWidth}`;
    });
    expect(focus).not.toContain('none');
    expect(await page.locator('h1').count()).toBe(1);
    await page.close();
  });
});

describe('documentation accessibility', () => {
  it('keeps text contrast at 4.5:1 on an article of every section and on the search results', async () => {
    for (const path of [
      '/docs/ui-architecture/ui-inspector',
      '/docs/user-guide/guide-table-create',
      '/docs/developer/api-core',
    ]) {
      const { page } = await open(path);
      expect(await contrastFailures(page, 'body'), path).toEqual([]);
      await page.close();
    }
    const { page } = await open('/docs');
    await page.getByLabel('Search documentation').fill('table');
    await page.waitForSelector('.dx-hit');
    expect(await contrastFailures(page, 'body')).toEqual([]);
    await page.close();
  });

  it('names every control and does not repeat an id', async () => {
    const { page } = await open('/docs/developer/api-designer');
    const problems = await page.evaluate(() => {
      const issues: string[] = [];
      const seen = new Map<string, number>();
      for (const node of document.querySelectorAll('[id]'))
        seen.set(node.id, (seen.get(node.id) ?? 0) + 1);
      for (const [id, count] of seen) if (count > 1) issues.push(`duplicate id ${id}`);
      for (const control of document.querySelectorAll('a, button, input, select, textarea')) {
        const named =
          control.getAttribute('aria-label') !== null ||
          control.textContent.trim() !== '' ||
          (control.id !== '' && document.querySelector(`label[for="${control.id}"]`) !== null);
        if (!named) issues.push(`unnamed ${control.tagName}`);
      }
      return issues;
    });
    expect(problems).toEqual([]);
    await page.close();
  });

  it('closes the navigation drawer with Escape and returns focus to its button', async () => {
    const { page } = await open('/docs/ui-architecture/ui-components', 390, 844);
    const toggle = page.getByRole('button', { name: 'Toggle navigation' });
    await toggle.click();
    expect(
      await page.locator('.dx-side').evaluate((node) => node.getBoundingClientRect().left >= 0),
    ).toBe(true);
    await page.keyboard.press('Escape');
    expect(
      await page.locator('.dx-side').evaluate((node) => node.getBoundingClientRect().right <= 0),
    ).toBe(true);
    expect(await toggle.evaluate((node) => node === document.activeElement)).toBe(true);
    await page.close();
  });

  it('marks the current page and the expanded state of the tree groups', async () => {
    const { page } = await open('/docs/ui-architecture/ui-canvas');
    expect(await page.locator('.dx-nav a[aria-current=page]').count()).toBe(1);
    const groups = await page
      .locator('.dx-group button')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('aria-expanded')));
    expect(groups.every((value) => value === 'true' || value === 'false')).toBe(true);
    await page.close();
  });
});
