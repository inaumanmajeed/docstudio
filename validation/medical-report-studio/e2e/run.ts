import { chromium } from 'playwright';
import { startHarness } from './harness.js';

const harness = await startHarness({ name: 'e2e-dist', port: 5199 });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors: string[] = [];
page.on('pageerror', (error) => errors.push(String(error)));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
const results: [string, boolean][] = [];
try {
  await page.goto(harness.url);
  await page.waitForSelector('[data-testid="designer"]');
  results.push(['designer mounts from the npm package', true]);
  await page.locator('[data-tool="text"]').click();
  results.push([
    'toolbox inserts a component',
    (await page.locator('[data-layer^="text-"]').count()) === 1,
  ]);
  await page.getByRole('button', { name: 'View Report' }).click();
  const frame = page.locator('iframe[title="Report"]');
  await frame.waitFor();
  const html = (await frame.getAttribute('srcdoc')) ?? '';
  results.push([
    'View Report shows DocStudio output of the edited template',
    html.includes('data-ds-id="text-1"'),
  ]);
  results.push([
    'designer state is kept',
    (await page.locator('[data-testid="designer"]').count()) === 1,
  ]);
  await page.getByRole('button', { name: 'Back to builder' }).click();
  results.push([
    'back to builder shows the edit',
    (await page.locator('[data-layer="text-1"]').count()) === 1,
  ]);
  results.push(['no browser errors', errors.length === 0]);
} finally {
  await browser.close();
  await harness.close();
}
for (const [name, ok] of results) process.stdout.write(`${ok ? 'PASS' : 'FAIL'} ${name}\n`);
process.exit(results.every(([, ok]) => ok) ? 0 : 1);
