import { chromium } from 'playwright';
import { startHarness } from './harness.js';

const harness = await startHarness({ name: 'e2e-feature-preview', port: 5198 });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (error) => errors.push(String(error)));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
const results: [string, boolean][] = [];
try {
  await page.goto(harness.url);
  await page.getByRole('button', { name: 'Feature preview' }).click();
  results.push([
    'the Feature preview tab becomes active after clicking it',
    await page.getByRole('button', { name: 'Feature preview' }).isDisabled(),
  ]);

  const frame = page.frameLocator('iframe[title="Document preview"]');
  await frame.locator('body').waitFor();
  const previewText = (await frame.locator('body').innerText()).replaceAll(/\s+/g, ' ');
  results.push([
    'sample A data renders in the live preview (fieldList, table, checkbox text)',
    previewText.includes('Harbor Terminal 4') &&
      previewText.includes('Drive belt tension') &&
      previewText.includes('Overall inspection passed'),
  ]);
  results.push(['the watermark text renders', previewText.includes('SAMPLE')]);

  await page.getByRole('button', { name: 'Sample B' }).click();
  await page.waitForFunction(
    () => {
      const el = document.querySelector('iframe[title="Document preview"]') as HTMLIFrameElement | null;
      return el?.contentDocument?.body.innerText.includes('Riverside Depot 2') === true;
    },
    undefined,
    { timeout: 5000 },
  );
  results.push(['switching to Sample B re-renders the preview with new data', true]);

  const diagnosticsText = await page.getByText(/errors, \d+ warnings/).innerText();
  results.push(['the template compiles with no errors', diagnosticsText.startsWith('0 errors')]);

  results.push(['no browser errors', errors.length === 0]);
} finally {
  await browser.close();
  await harness.close();
}
for (const [name, ok] of results) process.stdout.write(`${ok ? 'PASS' : 'FAIL'} ${name}\n`);
process.exit(results.every(([, ok]) => ok) ? 0 : 1);
