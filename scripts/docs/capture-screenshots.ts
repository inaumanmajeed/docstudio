import { readFileSync, writeFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { createExampleHost } from '../../examples/host/src/server.js';

const root = join(import.meta.dirname, '..', '..');
const assets = join(root, 'docs', 'center', 'assets');

interface Region {
  readonly id: string;
  readonly label: string;
  readonly article: string;
  readonly selector: string;
}

const REGIONS: readonly Region[] = [
  { id: 'host', label: 'Application header', article: 'ui-header-toolbar', selector: '.host-bar' },
  {
    id: 'toolbar',
    label: 'Editor toolbar',
    article: 'ui-header-toolbar',
    selector: '.dsd-toolbar',
  },
  { id: 'toolbox', label: 'Toolbox', article: 'ui-toolbox', selector: '.dsd-toolbox' },
  { id: 'layers', label: 'Layers panel', article: 'ui-layers', selector: '.dsd-layers' },
  { id: 'ruler', label: 'Rulers', article: 'ui-rulers', selector: '[data-testid="ruler-x"]' },
  { id: 'canvas', label: 'Canvas and document page', article: 'ui-canvas', selector: '.dsd-stage' },
  { id: 'tabs', label: 'Right panel tabs', article: 'ui-inspector', selector: '.dsd-tabs' },
  {
    id: 'inspector',
    label: 'Inspector',
    article: 'ui-inspector',
    selector: '.dsd-right',
  },
];

async function openLayers(page: Page): Promise<void> {
  const head = page.locator('.dsd-layers > .dsd-group > .dsd-group-head');
  if ((await head.getAttribute('aria-expanded')) === 'false') await head.click();
}

async function loadTemplate(page: Page, file: string, data: unknown): Promise<void> {
  await page.getByRole('tab', { name: 'JSON' }).click();
  await page
    .locator('textarea.dsd-json')
    .fill(readFileSync(join(root, 'tests', 'golden', file), 'utf8'));
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('tab', { name: 'Data' }).click();
  await page.locator('textarea[aria-label="Sample data"]').fill(JSON.stringify(data, null, 2));
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('tab', { name: 'Inspector' }).click();
  await page.waitForTimeout(600);
}

async function main(): Promise<void> {
  const directory = await mkdtemp(join(tmpdir(), 'docstudio-shots-'));
  const host = await createExampleHost({ directory });
  const server = createServer(host.handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  const base = `http://127.0.0.1:${String(port)}/`;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(base);
    await page.waitForSelector('[data-testid="designer"]');
    await page.waitForTimeout(800);
    const invoiceData: unknown = JSON.parse(
      readFileSync(join(root, 'tests', 'golden', 'invoice.data.json'), 'utf8'),
    );
    await loadTemplate(page, 'invoice.template.json', invoiceData);
    await openLayers(page);
    await page.locator('[data-layer="title"]').click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(assets, 'ui-overview.png') });
    const regions = [];
    for (const region of REGIONS) {
      const box = await page.locator(region.selector).first().boundingBox();
      if (box === null) throw new Error(`no box for ${region.selector}`);
      regions.push({
        id: region.id,
        label: region.label,
        article: region.article,
        x: Math.round(box.x),
        y: Math.round(box.y),
        w: Math.round(box.width),
        h: Math.round(box.height),
      });
    }
    writeFileSync(
      join(assets, 'ui-map.json'),
      `${JSON.stringify({ image: 'ui-overview.png', width: 1440, height: 900, regions }, null, 1)}\n`,
    );
    const left = await page.locator('.dsd-side:not(.dsd-right)').boundingBox();
    if (left !== null) {
      await page.screenshot({
        path: join(assets, 'ui-left-panel.png'),
        clip: { x: 0, y: left.y, width: left.width, height: Math.min(left.height, 760) },
      });
    }
    const right = await page.locator('.dsd-right').boundingBox();
    if (right !== null) {
      await page.screenshot({
        path: join(assets, 'ui-inspector.png'),
        clip: { x: right.x, y: right.y, width: right.width, height: Math.min(right.height, 760) },
      });
    }
    await page.getByRole('tab', { name: 'Data' }).click();
    await page.waitForTimeout(300);
    if (right !== null) {
      await page.screenshot({
        path: join(assets, 'ui-data.png'),
        clip: { x: right.x, y: right.y, width: right.width, height: Math.min(right.height, 760) },
      });
    }
    await page.getByRole('tab', { name: 'Inspector' }).click();

    const certificate: unknown = JSON.parse(
      readFileSync(join(root, 'tests', 'golden', 'certificate.data.json'), 'utf8'),
    );
    await loadTemplate(page, 'certificate.template.json', certificate);
    await page.getByRole('combobox', { name: 'Zoom', exact: true }).click();
    await page.locator('[role="option"][data-value="0.75"]').click();
    await page.waitForTimeout(400);
    await page.locator('[data-layer="who"]').click();
    await page.waitForTimeout(500);
    const frame = await page.getByTestId('frame-editor').boundingBox();
    if (frame !== null) {
      const from = { x: frame.x + 60, y: frame.y + frame.height / 2 };
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x, from.y + 30 * (96 / 25.4) * 0.75 + 1, { steps: 8 });
      const canvas = await page.getByTestId('canvas').boundingBox();
      if (canvas !== null) {
        await page.screenshot({
          path: join(assets, 'ui-guides.png'),
          clip: {
            x: canvas.x - 24,
            y: canvas.y - 24,
            width: Math.min(canvas.width + 24, 1000),
            height: Math.min(canvas.height + 24, 620),
          },
        });
      }
      await page.mouse.up();
    }
    const narrow = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    });
    await narrow.goto(base);
    await narrow.waitForSelector('[data-testid="designer"]');
    await narrow.waitForTimeout(800);
    await narrow.getByRole('button', { name: 'Tools panel', exact: true }).click();
    await narrow.waitForTimeout(400);
    await narrow.screenshot({ path: join(assets, 'ui-narrow.png') });
  } finally {
    await browser.close();
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
    await host.close();
    await rm(directory, { recursive: true, force: true });
  }
}

await main();
process.stdout.write('screenshots written\n');
