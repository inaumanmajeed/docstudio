import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, type Page } from 'playwright';
import sharp from 'sharp';

const root = join(import.meta.dirname, '..');
const output = join(root, 'public', 'screenshots');
const VIEWPORT = { width: 1440, height: 900 };

async function save(
  page: Page,
  name: string,
  clip?: Parameters<Page['screenshot']>[0],
): Promise<void> {
  const png = await page.screenshot({ ...clip });
  await sharp(png)
    .webp({ quality: 82 })
    .toFile(join(output, `${name}.webp`));
  console.log(`wrote ${name}.webp`);
}

async function open(page: Page, base: string, example?: string): Promise<void> {
  const suffix = example === undefined ? '' : `?example=${example}`;
  await page.goto(`${base}/${suffix}`);
  await page.waitForSelector('[data-testid="designer"]');
  await page.waitForTimeout(900);
}

async function main(): Promise<void> {
  const directory = await mkdtemp(join(tmpdir(), 'docstudio-site-shots-'));
  const bundle = join(directory, 'designer.js');
  await build({
    entryPoints: [join(root, 'scripts', 'designer-entry.tsx')],
    bundle: true,
    format: 'esm',
    outfile: bundle,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'error',
  });
  await writeFile(
    join(directory, 'index.html'),
    '<!doctype html><html><head><meta charset="utf-8"><title>Designer</title><style>html,body{margin:0;height:100%}</style></head><body><div id="root"></div><script type="module" src="/designer.js"></script></body></html>',
  );
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const example = /^\/example\/([a-z-]+)\/(template|data)\.json$/.exec(url.pathname);
    if (example !== null) {
      const file = join(root, 'content', 'examples', example[1] ?? '', `${example[2] ?? ''}.json`);
      response.setHeader('content-type', 'application/json');
      response.end(readFileSync(file));
      return;
    }
    if (url.pathname === '/designer.js') {
      response.setHeader('content-type', 'text/javascript');
      response.end(readFileSync(bundle));
      return;
    }
    response.setHeader('content-type', 'text/html');
    response.end(readFileSync(join(directory, 'index.html')));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  const base = `http://127.0.0.1:${String(port)}`;
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
    const page = await context.newPage();

    await open(page, base);
    await save(page, 'designer-empty');

    await open(page, base, 'laboratory-report');
    await page
      .locator('iframe')
      .first()
      .contentFrame()
      .getByText('Glucose, fasting')
      .first()
      .click();
    await page.waitForTimeout(700);
    await save(page, 'designer-laboratory-report');

    const left = await page.locator('.dsd-side:not(.dsd-right)').boundingBox();
    if (left !== null) {
      await save(page, 'designer-toolbox', {
        clip: { x: 0, y: left.y, width: left.width, height: Math.min(left.height, 820) },
      });
    }
    const right = await page.locator('.dsd-right').boundingBox();
    if (right !== null) {
      await save(page, 'designer-inspector', {
        clip: { x: right.x, y: right.y, width: right.width, height: Math.min(right.height, 820) },
      });
    }

    await page.getByRole('tab', { name: 'Data' }).click();
    await page.waitForTimeout(400);
    await save(page, 'designer-data');

    await page.getByRole('tab', { name: 'JSON' }).click();
    await page.waitForTimeout(400);
    await save(page, 'designer-json');

    await page.getByRole('tab', { name: 'Inspector' }).click();
    await page.getByRole('button', { name: 'View', exact: true }).click();
    await page.waitForTimeout(900);
    await save(page, 'designer-view');
  } finally {
    await browser.close();
    server.close();
    await rm(directory, { recursive: true, force: true });
  }
}

await main();
