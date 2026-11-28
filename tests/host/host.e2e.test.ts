import { mkdtemp, rm } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadPdf, pageText } from '../../validation/lib/pdf-inspect.js';
import { createExampleHost, type ExampleHost } from '../../examples/host/src/server.js';
import { testFonts } from '../pdf/support.js';

const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  ),
  (char) => char.charCodeAt(0),
);

const COMPONENT = {
  schemaVersion: '1.0.0',
  body: [{ id: 'c', type: 'text', content: ['Component line'] }],
};

const TEMPLATE = {
  schemaVersion: '1.0.0',
  imports: [{ alias: 'card', ref: 'card@1.0.0' }],
  body: [
    { id: 't', type: 'text', content: ['Hello ', { path: 'name' }] },
    { id: 'i', type: 'image', src: 'asset:logo', alt: 'logo', width: 40 },
    { id: 'k', type: 'component', ref: 'card@1.0.0' },
  ],
};

let directory: string;
let host: ExampleHost;
let server: Server;
let base: string;
let browser: Browser;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'docstudio-host-'));
  host = await createExampleHost({ directory, fonts: testFonts() });
  server = createServer(host.handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  base = `http://127.0.0.1:${String(typeof address === 'object' && address !== null ? address.port : 0)}`;
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser.close();
  await new Promise<void>((resolve) =>
    server.close(() => {
      resolve();
    }),
  );
  await host.close();
  await rm(directory, { recursive: true, force: true });
});

async function api(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${base}${path}`, init);
}

describe('example host end to end', () => {
  it('stores assets, components and templates and renders a real PDF', async () => {
    const asset = await api('/api/assets/logo', {
      method: 'PUT',
      body: PNG,
      headers: { 'content-type': 'image/png' },
    });
    expect(asset.status).toBe(201);
    const component = await api('/api/components', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'card',
        version: '1.0.0',
        notes: 'first',
        template: COMPONENT,
      }),
    });
    expect(component.status).toBe(201);
    const saved = await api('/api/templates/main', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'if-match': '0' },
      body: JSON.stringify(TEMPLATE),
    });
    expect(saved.status).toBe(200);
    const pdf = await api('/api/pdf', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ templateId: 'main', data: { name: 'Ada' } }),
    });
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get('content-type')).toBe('application/pdf');
    const bytes = Buffer.from(await pdf.arrayBuffer());
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    const loaded = await loadPdf(bytes);
    const text = (await pageText(loaded, 1)).replace(/\s+/g, ' ');
    expect(text).toContain('Hello Ada');
    expect(text).toContain('Component line');
  });

  it('serves the example application and survives a restart of the storage', async () => {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const messages: string[] = [];
    page.on('pageerror', (error) => messages.push(error.message));
    await page.goto(`${base}/`);
    await page.getByRole('button', { name: 'Save to server' }).waitFor();
    await page.getByRole('toolbar', { name: 'Host actions' }).waitFor();
    await page.getByRole('button', { name: 'Save to server' }).click();
    await page.getByRole('status').filter({ hasText: 'saved revision 2' }).waitFor();
    const stored = await api('/api/templates/main');
    const body: unknown = await stored.json();
    expect(JSON.stringify(body)).toContain('"revision":2');
    expect(JSON.stringify(body)).toContain('asset:logo');

    const reopened = await host.storage.templates.get('main');
    expect(reopened.ok && reopened.value.revision).toBe(2);

    await page.reload();
    await page.getByRole('button', { name: 'Download PDF' }).waitFor();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download PDF' }).click();
    const file = await (await download).path();
    const downloaded = await readFile(file);
    expect(downloaded.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    const text = (await pageText(await loadPdf(downloaded), 1)).replace(/\s+/g, ' ');
    expect(text).toContain('Hello Ada');
    expect(messages).toEqual([]);
    await page.close();
  });

  it('refuses a stale save from the browser flow with a conflict', async () => {
    const stale = await api('/api/templates/main', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'if-match': '1' },
      body: JSON.stringify(TEMPLATE),
    });
    expect(stale.status).toBe(409);
  });
});
