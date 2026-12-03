import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { startHarness } from './harness.js';

const app = join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  'examples',
  'integration',
  'medical-report-studio',
);
const harness = await startHarness({ name: 'e2e-dist', port: 5199 });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
await context.addInitScript(
  'window.__prints = []; window.print = function () { if (window === window.top) return; window.top.__prints.push(document.documentElement.outerHTML); window.dispatchEvent(new Event("afterprint")); };',
);
const page = await context.newPage();
const errors: string[] = [];
const logs: string[] = [];
const requests: string[] = [];
page.on('pageerror', (error) => errors.push(String(error)));
page.on('request', (request) => requests.push(request.url()));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
  if (message.text().startsWith('DocStudio Medical Report')) logs.push(message.text());
});
const results: [string, boolean][] = [];
try {
  const manifest = JSON.parse(
    readFileSync(join(app, 'node_modules', 'docstudio', 'package.json'), 'utf8'),
  ) as {
    version?: string;
  };
  const own = JSON.parse(readFileSync(join(app, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
  };
  const lock = readFileSync(join(app, 'package-lock.json'), 'utf8');
  results.push([
    'the app uses the published docstudio 0.2.0 from the registry',
    manifest.version === '0.2.0' &&
      own.dependencies?.['docstudio'] === '0.2.0' &&
      !lstatSync(join(app, 'node_modules', 'docstudio')).isSymbolicLink() &&
      lock.includes('https://registry.npmjs.org/docstudio/-/docstudio-0.2.0.tgz'),
  ]);
  const assets = readdirSync(join(harness.out, 'assets')).filter((file) => file.endsWith('.js'));
  const bundle = assets
    .map((file) => readFileSync(join(harness.out, 'assets', file), 'utf8'))
    .join('');
  results.push([
    'the bundle has no Playwright, server module or Node import',
    !/playwright|docstudio\/server|"node:/.test(bundle),
  ]);

  await page.goto(harness.url);
  await page.waitForSelector('[data-testid="designer"]');
  const buttons = await page.locator('.dsd-actions button').allTextContents();
  results.push([
    'the built-in actions show View, Print and Submit from onSubmit alone',
    buttons.join('|') === 'View|Print|Submit',
  ]);

  await page.locator('[data-tool="text"]').click();
  await page
    .frameLocator('[data-testid="designer"] iframe')
    .locator('[data-ds-id="text-1"]')
    .waitFor();
  await page.getByRole('button', { name: 'View', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Document preview' });
  await dialog.waitFor();
  const frame = dialog.frameLocator('iframe');
  await frame.locator('[data-ds-id="text-1"]').waitFor();
  results.push([
    'View shows the rendered document of the edited template without designer controls',
    (await frame.locator('.dsd-root').count()) === 0,
  ]);
  await page.keyboard.press('Escape');
  results.push(['View closes with Escape', (await page.getByRole('dialog').count()) === 0]);

  await page.getByRole('button', { name: 'Print', exact: true }).click();
  await page.waitForFunction(() => (Reflect.get(window, '__prints') as string[]).length === 1);
  const printed = await page.evaluate(() => (Reflect.get(window, '__prints') as string[])[0] ?? '');
  results.push([
    'Print sends only the rendered document to the browser print dialog',
    printed.includes('@page') &&
      printed.includes('data-ds-id="text-1"') &&
      !printed.includes('dsd-root'),
  ]);
  results.push([
    'the temporary print frame is removed',
    (await page.locator('iframe[title="Print document"]').count()) === 0,
  ]);

  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('.dsd-status')?.getAttribute('data-state') === 'saved',
  );
  results.push([
    'Submit calls onSubmit with the template and the data and shows Saved',
    logs.length === 2 &&
      logs[0]?.includes('Template') === true &&
      logs[1]?.includes('Data') === true,
  ]);

  const origin = new URL(harness.url).origin;
  results.push([
    'only static files of the app are requested',
    requests
      .filter((url) => !/^(data|about|blob):/.test(url))
      .every((url) => url.startsWith(origin)),
  ]);
  results.push(['no browser errors', errors.length === 0]);
} finally {
  await browser.close();
  await harness.close();
}
for (const [name, ok] of results) process.stdout.write(`${ok ? 'PASS' : 'FAIL'} ${name}\n`);
process.exit(results.every(([, ok]) => ok) ? 0 : 1);
