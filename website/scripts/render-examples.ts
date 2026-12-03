import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderDocument } from 'docstudio';
import { chromium } from 'playwright';
import sharp from 'sharp';

const root = join(import.meta.dirname, '..');
const source = join(root, 'content', 'examples');
const output = join(root, 'public', 'examples');
const A4_HEIGHT_PX = 1123;

function readJson(path: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
  return parsed;
}

const browser = await chromium.launch();
try {
  for (const slug of readdirSync(source)) {
    const template = readJson(join(source, slug, 'template.json'));
    const data = readJson(join(source, slug, 'data.json'));
    const result = renderDocument(template, data, { target: 'screen', title: slug });
    if (!result.ok || result.diagnostics.length > 0) {
      throw new Error(`${slug}: ${JSON.stringify(result.diagnostics)}`);
    }
    const page = await browser.newPage({
      viewport: { width: 1000, height: 1400 },
      deviceScaleFactor: 2,
    });
    await page.setContent(result.html);
    const sheet = await page.locator('.ds-sheet').boundingBox();
    if (sheet === null) throw new Error(`${slug}: no sheet`);
    const png = await page.screenshot({
      clip: {
        x: sheet.x,
        y: sheet.y,
        width: sheet.width,
        height: Math.min(sheet.height, A4_HEIGHT_PX),
      },
    });
    await sharp(png)
      .webp({ quality: 85 })
      .toFile(join(output, `${slug}.webp`));
    console.log(`wrote ${slug}.webp`);
    await page.close();
  }
} finally {
  await browser.close();
}
