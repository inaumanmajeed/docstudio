import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderDocument } from 'docstudio';
import { chromium, type Page } from 'playwright';
import sharp from 'sharp';

const root = join(import.meta.dirname, '..');
const output = join(root, 'public', 'features');
const RATIO = 0.625;

function readJson(path: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
  return parsed;
}

const rtlTemplate = {
  schemaVersion: '1.0.0',
  name: 'RTL sample',
  config: {
    page: { size: 'A4', margins: 14, direction: 'rtl' },
    locale: 'ar',
    missingData: 'warn',
  },
  styles: {
    title: { fontSize: 22, fontWeight: 'bold', color: '#1e3a5f' },
    muted: { fontSize: 10, color: '#6b7280' },
  },
  body: [
    { id: 'title', type: 'text', styleRef: 'title', content: [{ path: 'title' }] },
    { id: 'sub', type: 'text', styleRef: 'muted', content: [{ path: 'subtitle' }] },
    {
      id: 'items',
      type: 'table',
      source: { path: 'items' },
      zebra: true,
      columns: [
        { id: 'name', header: 'الصنف', cell: { path: 'name' } },
        { id: 'qty', header: 'الكمية', align: 'end', cell: { path: 'qty' } },
        { id: 'price', header: 'السعر', align: 'end', cell: { path: 'price' } },
      ],
    },
  ],
};

const rtlData = {
  title: 'فاتورة',
  subtitle: 'مثال لمستند من اليمين إلى اليسار',
  items: [
    { name: 'مراجعة التصميم', qty: 2, price: 240 },
    { name: 'إعداد القالب', qty: 1, price: 480 },
    { name: 'دعم فني', qty: 3, price: 150 },
    { name: 'تدريب الفريق', qty: 1, price: 600 },
    { name: 'تكامل البيانات', qty: 2, price: 320 },
    { name: 'مراجعة الجودة', qty: 4, price: 90 },
    { name: 'تسليم المستندات', qty: 5, price: 60 },
    { name: 'صيانة القوالب', qty: 2, price: 180 },
  ],
};

async function shoot(page: Page, html: string, name: string, tableOnly: boolean): Promise<void> {
  await page.setContent(html);
  const sheet = await page.locator('.ds-sheet').boundingBox();
  if (sheet === null) throw new Error(`${name}: no sheet`);
  let top = sheet.y;
  if (tableOnly) {
    const table = await page.locator('table').first().boundingBox();
    if (table !== null) top = Math.max(sheet.y, table.y - 4);
  }
  const png = await page.screenshot({
    clip: { x: sheet.x, y: top, width: sheet.width, height: sheet.width * RATIO },
  });
  await sharp(png)
    .webp({ quality: 85 })
    .toFile(join(output, `${name}.webp`));
  console.log(`wrote ${name}.webp`);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1000, height: 1400 },
    deviceScaleFactor: 2,
  });
  const lab = join(root, 'content', 'examples', 'laboratory-report');
  const labResult = renderDocument(
    readJson(join(lab, 'template.json')),
    readJson(join(lab, 'data.json')),
    { target: 'screen', title: 'Laboratory report' },
  );
  if (!labResult.ok) throw new Error('laboratory report did not render');
  await shoot(page, labResult.html, 'tables', true);
  const rtlResult = renderDocument(rtlTemplate, rtlData, {
    target: 'screen',
    title: 'RTL sample',
    lang: 'ar',
  });
  if (!rtlResult.ok || rtlResult.diagnostics.length > 0) {
    throw new Error(JSON.stringify(rtlResult.diagnostics));
  }
  await shoot(page, rtlResult.html, 'rtl', false);
} finally {
  await browser.close();
}
