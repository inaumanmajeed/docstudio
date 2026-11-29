import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { REPORT_TEMPLATE } from '../src/report-template.js';
import { hostContrast, unnamedControls } from './a11y.js';
import { readPdf, renderPage } from './pdf-tools.js';

const root = join(import.meta.dirname, '..');
const shots = join(root, 'screenshots');
const artifacts = join(root, 'artifacts');
const port = process.env['PORT'] ?? '5199';
const base = `http://127.0.0.1:${port}/`;

interface Result {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

const results: Result[] = [];

function check(name: string, ok: boolean, detail = ''): void {
  results.push({ name, ok, detail });
  process.stdout.write(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : `: ${detail}`}\n`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function findNode(value: unknown, id: string): Record<string, unknown> | undefined {
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = findNode(entry, id);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  if (!isRecord(value)) return undefined;
  if (value['id'] === id) return value;
  for (const child of Object.values(value)) {
    const found = findNode(child, id);
    if (found !== undefined) return found;
  }
  return undefined;
}

function startServer(): Promise<ChildProcess> {
  const child = spawn('npx', ['tsx', 'server/index.ts'], {
    cwd: root,
    env: { ...process.env, PORT: port },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk: Buffer) => {
      if (chunk.toString().includes('Medical Report Studio at')) resolve(child);
    });
    child.on('exit', (code) => {
      reject(new Error(`server exited with ${String(code)}`));
    });
  });
}

async function shot(page: Page, name: string, keep = true): Promise<void> {
  await page.screenshot({ path: join(keep ? shots : artifacts, `${name}.png`) });
}

async function canvasHas(page: Page, text: string, expected: boolean): Promise<void> {
  await page.waitForFunction(
    ([needle, want]) =>
      (
        document.querySelector('iframe')?.contentDocument?.documentElement?.textContent ?? ''
      ).includes(needle as string) === want,
    [text, expected],
  );
}

async function savedJson(page: Page): Promise<string> {
  return (await page.getByTestId('json-view').textContent()) ?? '';
}

async function downloadPdf(page: Page, name: string): Promise<Uint8Array> {
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const file = await (await download).path();
  const bytes = readFileSync(file);
  writeFileSync(join(artifacts, `${name}.pdf`), bytes);
  return new Uint8Array(bytes);
}

async function main(): Promise<void> {
  mkdirSync(shots, { recursive: true });
  mkdirSync(artifacts, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1500, height: 950 },
    permissions: ['clipboard-read', 'clipboard-write'],
    acceptDownloads: true,
  });
  await context.addInitScript('window.__name = (target) => target;');
  const page = await context.newPage();
  const errors: string[] = [];
  const logged: { text: string; arg: unknown }[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
    if (message.text().startsWith('DocStudio Medical Report Template:')) {
      void message
        .args()[1]
        ?.jsonValue()
        .then((arg) => {
          logged.push({ text: message.text(), arg });
        });
    }
  });
  try {
    await page.goto(base);
    await page.waitForSelector('[data-testid="designer"]');
    await canvasHas(page, 'Amelia Hart', true);
    check('designer initializes with the medical report', true);
    await shot(page, '01-designer-initial');
    const contrast = await hostContrast(page);
    check('host chrome has 4.5:1 text contrast', contrast.length === 0, contrast.join(' | '));
    const unnamed = await unnamedControls(page);
    check('host controls have accessible names', unnamed.length === 0, unnamed.join(', '));
    await page.keyboard.press('Tab');
    const firstFocus = await page.evaluate(
      () =>
        document.activeElement?.getAttribute('aria-label') ??
        document.activeElement?.textContent ??
        '',
    );
    check('keyboard focus reaches a host control', firstFocus !== '', firstFocus);
    check(
      'template starts valid',
      (await page.getByTestId('status-validity').textContent()) === 'Template valid',
    );

    await page.locator('[data-layer="patient-title"]').click();
    await page.getByRole('button', { name: /^Segment 1:/ }).click();
    await page.getByLabel('Segment 1: Text', { exact: true }).fill('Patient details');
    await canvasHas(page, 'Patient details', true);
    check('editing text updates the canvas', true);

    await page.locator('[data-layer="report-number"]').click();
    await page.getByLabel('Size', { exact: true }).fill('11');
    check(
      'changing a property marks the template unsaved',
      (await page.getByTestId('status-saved').textContent()) === 'Unsaved changes',
    );

    await page.locator('[data-tool="text"]').click();
    await page.waitForSelector('[data-layer="text-1"]');
    await page.getByRole('button', { name: 'Add binding' }).click();
    await page.getByRole('button', { name: /^Segment 2:/ }).click();
    const picker = page.getByRole('combobox', { name: 'Segment 2: Data path', exact: true });
    await picker.fill('patient.phone');
    await picker.press('Enter');
    await canvasHas(page, '+1 555 0142', true);
    check('adding a component and binding data shows the sample value', true);
    await shot(page, '02-designer-edited', false);

    await page.getByRole('button', { name: 'Preview' }).click();
    await page.waitForSelector('iframe[title="Rendered report"]');
    const preview = page.frameLocator('iframe[title="Rendered report"]');
    await preview.locator('body').waitFor();
    const previewText = (await preview.locator('body').textContent()) ?? '';
    check(
      'preview renders the report from the real renderer',
      previewText.includes('Amelia Hart') &&
        previewText.includes('Hemoglobin') &&
        previewText.includes('Patient details'),
    );
    await shot(page, '03-preview');
    check(
      'preview dialog moves focus to Close and is named',
      (await page.evaluate(() => document.activeElement?.textContent)) === 'Close' &&
        (await page.getByRole('dialog', { name: 'Report preview' }).count()) === 1,
    );
    check(
      'preview contrast',
      (await hostContrast(page)).length === 0,
      (await hostContrast(page)).join(' | '),
    );
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    check(
      'Escape closes the preview and returns focus to the Preview button',
      (await page.evaluate(() => document.activeElement?.textContent)) === 'Preview',
    );

    await page.getByRole('button', { name: 'Save Template' }).click();
    await page.waitForSelector('[data-testid="json-view"]');
    await page.getByText('All changes saved').waitFor();
    const panelText = await savedJson(page);
    const panel: unknown = JSON.parse(panelText);
    check(
      'save logs the template to the console',
      logged.length === 1,
      `${String(logged.length)} log entries`,
    );
    check(
      'console object equals the JSON panel',
      JSON.stringify(logged[0]?.arg) === JSON.stringify(panel),
    );
    check(
      'saved template holds the edits',
      findNode(panel, 'text-1') !== undefined &&
        JSON.stringify(findNode(panel, 'patient-title')).includes('Patient details'),
    );
    check(
      'saved template is the complete template',
      isRecord(panel) &&
        panel['schemaVersion'] === '1.0.0' &&
        findNode(panel, 'investigations-table') !== undefined &&
        findNode(panel, 'footer-pages') !== undefined,
    );
    const stored = await page.evaluate(() =>
      window.localStorage.getItem('medical-report-studio.template'),
    );
    check('browser storage holds the same template', stored === JSON.stringify(panel));
    check(
      'confirmation is shown',
      ((await page.getByTestId('notice').textContent()) ?? '').includes('logged'),
    );
    await shot(page, '04-saved-json');

    await page.getByRole('button', { name: 'Copy JSON' }).click();
    await page.getByText('Copied to clipboard').waitFor();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    check('copy puts the displayed JSON on the clipboard', clipboard === panelText);

    const standard = await downloadPdf(page, 'standard');
    const standardPdf = await readPdf(standard);
    const firstPage = standardPdf.pages[0]?.text ?? '';
    check('pdf export returns a PDF', standardPdf.header === '%PDF-');
    check(
      'pdf contains header, patient, table and footer content',
      [
        'Northwind General Hospital',
        'Amelia Hart',
        'Hemoglobin',
        'Reference range',
        'Dr. Samuel Okafor',
        'Patient details',
        '+1 555 0142',
      ].every((text) => firstPage.includes(text)),
    );
    check(
      'pdf footer shows page numbering',
      standardPdf.pages.every((entry, index) =>
        entry.text.includes(`Page ${String(index + 1)} of ${String(standardPdf.pages.length)}`),
      ),
      `${String(standardPdf.pages.length)} pages`,
    );
    check(
      'export status reports the page count',
      ((await page.getByTestId('status-export').textContent()) ?? '').includes(
        `${String(standardPdf.pages.length)} pages`,
      ),
    );
    await renderPage(standard, 1, join(shots, '05-pdf-standard-page-1.png'));

    await page.reload();
    await page.waitForSelector('[data-testid="designer"]');
    await canvasHas(page, 'Patient details', true);
    check('saved template is restored after a reload', true);

    await page
      .getByLabel('Sample data', { exact: true })
      .selectOption({ label: 'Long report (multi-page)' });
    await canvasHas(page, 'panel 2', true);
    const long = await downloadPdf(page, 'long');
    const longPdf = await readPdf(long);
    const count = longPdf.pages.length;
    check('long report spans several pages', count >= 4, `${String(count)} pages`);
    check(
      'every page has its own page number',
      longPdf.pages.every((entry, index) =>
        entry.text.includes(`Page ${String(index + 1)} of ${String(count)}`),
      ),
    );
    check(
      'table header repeats across pages',
      longPdf.pages.filter((entry) => entry.text.includes('Reference range')).length >= 2,
    );
    check(
      'running header appears on every page',
      longPdf.pages.every(
        (entry) => entry.text.includes('Amelia Hart | MRN') || entry.text.includes('MRN-0048213'),
      ),
    );
    check('last page is not empty', (longPdf.pages[count - 1]?.text.length ?? 0) > 80);
    await renderPage(long, 1, join(shots, '06-pdf-long-page-1.png'));
    await renderPage(long, 2, join(artifacts, '07-pdf-long-page-2.png'));
    await renderPage(long, count, join(shots, '08-pdf-long-last-page.png'));

    await page.getByLabel('Sample data', { exact: true }).selectOption({ label: 'Missing data' });
    await canvasHas(page, 'Jordan Reyes', true);
    const missing = await downloadPdf(page, 'missing');
    const missingPdf = await readPdf(missing);
    const missingText = missingPdf.pages.map((entry) => entry.text).join(' ');
    check(
      'missing data shows placeholders instead of failing',
      missingText.includes('Jordan Reyes') && missingText.includes('Phone number -'),
      missingPdf.pages.length.toString(),
    );
    check(
      'empty table and list use their empty states',
      missingText.includes('No investigations were recorded') &&
        missingText.includes('No medication prescribed.'),
    );
    check(
      'conditional section is hidden without data',
      !missingText.includes('Follow-up instructions'),
    );
    await renderPage(missing, 1, join(shots, '09-pdf-missing-data.png'));

    await page.getByRole('button', { name: 'Reset to initial sample' }).click();
    await canvasHas(page, 'Patient details', false);
    const afterReset = await page.evaluate(() =>
      window.localStorage.getItem('medical-report-studio.template'),
    );
    check('reset clears the stored template', afterReset === null);
    await page.getByRole('button', { name: 'Save Template' }).click();
    await page.getByTestId('json-meta').filter({ hasText: 'characters' }).waitFor();
    const resetJson: unknown = JSON.parse(await savedJson(page));
    check(
      'reset restores the initial template exactly',
      JSON.stringify(resetJson) === JSON.stringify(REPORT_TEMPLATE),
    );
    await shot(page, '10-after-reset', false);

    check('no browser errors', errors.length === 0, errors.join(' | '));

    const narrow = await browser.newPage({ viewport: { width: 390, height: 900 } });
    await narrow.goto(base);
    await narrow.waitForSelector('[data-testid="designer"]');
    const overflow = await narrow.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    check(
      'host layout does not overflow on a phone width',
      overflow <= 1,
      `${String(overflow)} px`,
    );
    await narrow.screenshot({ path: join(shots, '11-responsive-390.png') });
    await narrow.close();
  } finally {
    await browser.close();
    server.kill('SIGTERM');
  }
  writeFileSync(join(artifacts, 'results.json'), JSON.stringify(results, null, 2));
  const failed = results.filter((entry) => !entry.ok);
  process.stdout.write(
    `${String(results.length - failed.length)}/${String(results.length)} checks passed\n`,
  );
  process.exit(failed.length === 0 ? 0 : 1);
}

await main();
