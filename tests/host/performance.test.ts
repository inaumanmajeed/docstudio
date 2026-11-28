import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createExampleHost, type ExampleHost } from '../../examples/host/src/server.js';
import { testFonts } from '../pdf/support.js';

const ARTIFACTS =
  process.env['DOCSTUDIO_ARTIFACTS_DIR'] ?? join(tmpdir(), 'docstudio-host-artifacts');

let directory: string;
let host: ExampleHost;
let server: Server;
let base: string;
const measurements: Record<string, number> = {};

function bigTemplate(nodes: number): unknown {
  return {
    schemaVersion: '1.0.0',
    body: Array.from({ length: nodes }, (_, index) => ({
      id: `t${String(index)}`,
      type: 'text',
      content: [`Line number ${String(index)} with some ordinary words in it`],
    })),
  };
}

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'docstudio-perf-'));
  host = await createExampleHost({
    directory,
    fonts: testFonts(),
    limits: { concurrency: 2, queueSize: 32 },
  });
  server = createServer(host.handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  base = `http://127.0.0.1:${String(typeof address === 'object' && address !== null ? address.port : 0)}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) =>
    server.close(() => {
      resolve();
    }),
  );
  await host.close();
  await rm(directory, { recursive: true, force: true });
  await mkdir(ARTIFACTS, { recursive: true });
  await writeFile(join(ARTIFACTS, 'host-performance.json'), JSON.stringify(measurements, null, 2));
});

describe('host end to end performance', () => {
  it('saves and loads a 2,000 node template quickly', async () => {
    const template = bigTemplate(2000);
    const started = performance.now();
    const saved = await fetch(`${base}/api/templates/big`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'if-match': '0' },
      body: JSON.stringify(template),
    });
    measurements['saveLargeMs'] = Math.round(performance.now() - started);
    expect(saved.status).toBe(200);
    const loadStart = performance.now();
    const loaded = await fetch(`${base}/api/templates/big`);
    await loaded.arrayBuffer();
    measurements['loadLargeMs'] = Math.round(performance.now() - loadStart);
    expect(loaded.status).toBe(200);
    expect(measurements['saveLargeMs']).toBeLessThan(3000);
    expect(measurements['loadLargeMs']).toBeLessThan(2000);
  });

  it('serves 200 sequential small reads and writes', async () => {
    const small = { schemaVersion: '1.0.0', body: [] };
    const started = performance.now();
    for (let index = 0; index < 100; index += 1) {
      const id = `small-${String(index)}`;
      const saved = await fetch(`${base}/api/templates/${id}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'if-match': '0' },
        body: JSON.stringify(small),
      });
      expect(saved.status).toBe(200);
      const read = await fetch(`${base}/api/templates/${id}`);
      expect(read.status).toBe(200);
      await read.arrayBuffer();
    }
    measurements['hundredWritesAndReadsMs'] = Math.round(performance.now() - started);
    expect(measurements['hundredWritesAndReadsMs']).toBeLessThan(15_000);
  });

  it('renders eight concurrent PDF requests through the handler with two workers', async () => {
    const doc = bigTemplate(40);
    await fetch(`${base}/api/templates/report`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'if-match': '0' },
      body: JSON.stringify(doc),
    });
    const started = performance.now();
    const responses = await Promise.all(
      Array.from({ length: 8 }, () =>
        fetch(`${base}/api/pdf`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ templateId: 'report' }),
        }),
      ),
    );
    const sizes: number[] = [];
    for (const response of responses) {
      expect(response.status).toBe(200);
      sizes.push((await response.arrayBuffer()).byteLength);
    }
    measurements['eightConcurrentPdfsMs'] = Math.round(performance.now() - started);
    measurements['pdfBytes'] = sizes[0] ?? 0;
    expect(sizes.every((size) => size > 1000)).toBe(true);
    expect(measurements['eightConcurrentPdfsMs']).toBeLessThan(60_000);
  });
});
