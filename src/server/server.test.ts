import { request } from 'node:http';
import { describe, expect, it } from 'vitest';
import { isRdt, marginsByKind } from '../core/index.js';
import { createIconRegistry, render } from '../render/index.js';
import { isPrivateAddress } from './addresses.js';
import { collectImageSources, prepareAssets } from './assets.js';
import { FAKE_PDF, FakeBrowser, type FakeBrowserOptions } from './fake-browser.fixture.js';
import { createPdfHttpServer } from './http.js';
import { fetchRemoteImage } from './network.js';
import { countPages, isPdf } from './pdf-info.js';
import { DOCUMENT_CSP, createPdfService } from './service.js';
import type { JobLog, NetworkAdapter, PdfServiceOptions, RemoteResponse } from './types.js';

function rdt(body: unknown[] = [], extra: Record<string, unknown> = {}): unknown {
  const parsed: unknown = JSON.parse(
    JSON.stringify({
      rdtVersion: '1',
      page: {
        width: 210,
        height: 297,
        orientation: 'portrait',
        margins: [15, 15, 15, 15],
        direction: 'ltr',
        mode: 'flow',
        locale: 'en',
      },
      body,
      ...extra,
    }),
  );
  return parsed;
}
const text = { kind: 'text', id: 't', style: {}, runs: [{ text: 'Hello <b>', bound: true }] };

function fixture(
  browserOptions: FakeBrowserOptions = {},
  serviceOptions: Partial<PdfServiceOptions> = {},
) {
  const browsers: FakeBrowser[] = [];
  const logs: JobLog[] = [];
  const service = createPdfService({
    launchBrowser: () => {
      if (browserOptions.failLaunch === true) return Promise.reject(new Error('no chromium'));
      const browser = new FakeBrowser(browserOptions);
      browsers.push(browser);
      return Promise.resolve(browser);
    },
    log: (entry) => logs.push(entry),
    ...serviceOptions,
  });
  return { service, browsers, logs };
}

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe('pdf-info', () => {
  it('counts pages from the page tree and detects PDFs', () => {
    expect(countPages(FAKE_PDF)).toBe(3);
    expect(
      countPages(new TextEncoder().encode('%PDF-1.4 /Type /Page\n/Type /Page\n/Type /Pages')),
    ).toBe(2);
    expect(countPages(new Uint8Array(0))).toBe(0);
    expect(isPdf(FAKE_PDF)).toBe(true);
    expect(isPdf(new TextEncoder().encode('<html>'))).toBe(false);
  });
});

describe('address classification', () => {
  it('blocks private, loopback, link-local, reserved and mapped addresses', () => {
    const blocked = [
      '0.0.0.0',
      '10.0.0.1',
      '127.0.0.1',
      '127.255.255.254',
      '100.64.0.1',
      '169.254.169.254',
      '172.16.0.1',
      '172.31.255.255',
      '192.0.0.1',
      '192.0.2.5',
      '192.168.1.1',
      '198.18.0.1',
      '198.51.100.1',
      '203.0.113.9',
      '224.0.0.1',
      '255.255.255.255',
      '::',
      '::1',
      'fc00::1',
      'fd12:3456::1',
      'fe80::1',
      'fe80::1%eth0',
      'ff02::1',
      '::ffff:127.0.0.1',
      '::ffff:10.0.0.1',
      '::ffff:7f00:1',
      '64:ff9b::7f00:1',
      '2002:7f00:1::',
      '2001:db8::1',
      '2001::1',
      '0:0:0:0:0:0:0:1',
      'not an address',
      '',
      '1.2.3',
      '1.2.3.4.5',
      '256.1.1.1',
      '01.2.3.4',
    ];
    for (const address of blocked) expect(isPrivateAddress(address), address).toBe(true);
  });
  it('allows public addresses', () => {
    for (const address of [
      '8.8.8.8',
      '1.1.1.1',
      '93.184.216.34',
      '172.15.0.1',
      '172.32.0.1',
      '100.63.0.1',
      '2606:4700:4700::1111',
      '2a00:1450:4001::200e',
      '::ffff:8.8.8.8',
    ]) {
      expect(isPrivateAddress(address), address).toBe(false);
    }
  });
});

describe('remote image fetching', () => {
  const ok = (overrides: Partial<RemoteResponse> = {}): RemoteResponse => ({
    status: 200,
    contentType: 'image/png',
    body: png,
    ...overrides,
  });
  const net = (
    response: RemoteResponse | Error,
    addresses: readonly string[] = ['93.184.216.34'],
  ) => {
    const calls: {
      lookups: string[];
      gets: { address: string; hostname: string; path: string }[];
    } = { lookups: [], gets: [] };
    const adapter: NetworkAdapter = {
      lookup: (hostname) => {
        calls.lookups.push(hostname);
        return Promise.resolve(addresses);
      },
      get: (req) => {
        calls.gets.push({ address: req.address, hostname: req.hostname, path: req.path });
        return response instanceof Error ? Promise.reject(response) : Promise.resolve(response);
      },
    };
    return { adapter, calls };
  };
  it('fetches a public image pinned to the resolved address', async () => {
    const { adapter, calls } = net(ok());
    const result = await fetchRemoteImage(
      'https://Cdn.Example/path/a.png?x=1',
      adapter,
      1000,
      1000,
    );
    expect(result).toMatchObject({ ok: true, mime: 'image/png' });
    expect(calls.lookups).toEqual(['cdn.example']);
    expect(calls.gets).toEqual([
      { address: '93.184.216.34', hostname: 'cdn.example', path: '/path/a.png?x=1' },
    ]);
  });
  it('rejects private and mixed resolutions without fetching', async () => {
    for (const addresses of [
      ['10.0.0.5'],
      ['127.0.0.1'],
      ['93.184.216.34', '10.0.0.5'],
      ['169.254.169.254'],
      ['::1'],
      [],
    ]) {
      const { adapter, calls } = net(ok(), addresses);
      const result = await fetchRemoteImage('https://cdn.example/a.png', adapter, 1000, 1000);
      expect(result.ok).toBe(false);
      expect(calls.gets).toEqual([]);
    }
  });
  it('rejects tricky hosts, ports and literals before any lookup', async () => {
    const urls = [
      'https://127.0.0.1/a.png',
      'https://10.1.2.3/a.png',
      'https://2130706433/a.png',
      'https://0x7f.1/a.png',
      'https://0177.0.0.1/a.png',
      'https://[::1]/a.png',
      'https://[::ffff:127.0.0.1]/a.png',
      'https://cdn.example:8443/a.png',
      'https://cdn.example./a.png',
      'https://a..b/a.png',
      'http://cdn.example/a.png',
      'https://user:pw@cdn.example/a.png',
      'https://cdn.example/a b.png',
      'file:///etc/passwd',
    ];
    for (const url of urls) {
      const { adapter, calls } = net(ok());
      expect((await fetchRemoteImage(url, adapter, 1000, 1000)).ok, url).toBe(false);
      expect(calls.gets).toEqual([]);
    }
  });
  it('accepts a public ipv4 literal and checks it', async () => {
    const { adapter, calls } = net(ok());
    expect((await fetchRemoteImage('https://93.184.216.34/a.png', adapter, 1000, 1000)).ok).toBe(
      true,
    );
    expect(calls.lookups).toEqual([]);
  });
  it('rejects redirects, wrong types, oversize and failures without echoing details', async () => {
    const cases: [RemoteResponse | Error][] = [
      [ok({ status: 302 })],
      [ok({ status: 404 })],
      [ok({ contentType: 'text/html' })],
      [ok({ contentType: 'image/svg+xml' })],
      [ok({ body: new Uint8Array(0) })],
      [ok({ body: new Uint8Array(2000) })],
      [new Error('secret internal host')],
    ];
    for (const [response] of cases) {
      const { adapter } = net(response);
      const result = await fetchRemoteImage('https://cdn.example/a.png', adapter, 1000, 1000);
      expect(result.ok).toBe(false);
      expect(JSON.stringify(result)).not.toContain('secret');
    }
    const lookupFails: NetworkAdapter = {
      lookup: () => Promise.reject(new Error('dns secret')),
      get: () => Promise.reject(new Error('no')),
    };
    const failed = await fetchRemoteImage('https://cdn.example/a.png', lookupFails, 1000, 1000);
    expect(JSON.stringify(failed)).not.toContain('secret');
  });
  it('collects image sources and prefetches only allowed remote images', async () => {
    const tree = rdt(
      [
        { kind: 'image', id: 'a', style: {}, src: 'asset:logo' },
        {
          kind: 'stack',
          id: 's',
          style: {},
          children: [
            { kind: 'image', id: 'b', style: {}, src: 'https://cdn.example/b.png' },
            { kind: 'image', id: 'c', style: {}, src: 'https://other.example/c.png' },
          ],
        },
      ],
      {
        header: { height: 5, children: [{ kind: 'image', id: 'd', style: {}, src: 'asset:head' }] },
      },
    );
    expect([...collectImageSources(tree)].sort()).toEqual([
      'asset:head',
      'asset:logo',
      'https://cdn.example/b.png',
      'https://other.example/c.png',
    ]);
    const { adapter, calls } = net(ok());
    const resolver = await prepareAssets(
      tree,
      {
        resolve: (id) =>
          id === 'logo' ? { kind: 'bytes', mime: 'image/png', bytes: png } : undefined,
        allowRemote: (url) => url.startsWith('https://cdn.example/'),
      },
      adapter,
      1000,
    );
    expect(calls.gets.map((g) => g.hostname)).toEqual(['cdn.example']);
    expect(resolver?.resolve('logo')).toMatchObject({ kind: 'bytes' });
    expect(resolver?.resolveUrl?.('https://cdn.example/b.png')).toMatchObject({ kind: 'bytes' });
    expect(resolver?.resolveUrl?.('https://other.example/c.png')).toBeUndefined();
    expect(resolver?.allowRemote?.('https://cdn.example/b.png')).toBe(false);
    expect(await prepareAssets(tree, undefined, adapter, 1000)).toBeUndefined();
  });
});

describe('service', () => {
  it('renders a request through a fresh context with interception and a restrictive CSP', async () => {
    const { service, browsers, logs } = fixture();
    const result = await service.render({ rdt: rdt([text]), options: { title: 'Secret title' } });
    expect(result).toMatchObject({ ok: true, pages: 3 });
    const browser = browsers[0];
    expect(browser?.contextsOpened).toBe(1);
    expect(browser?.contextsClosed).toBe(1);
    expect(browser?.lastPdfOptions).toMatchObject({
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: false,
    });
    expect(browser?.lastHtml).toContain(
      'Hello <bdi>Hello &lt;b&gt;</bdi>'.replace('Hello <bdi>', '<bdi>'),
    );
    const context = browser?.lastContext;
    const document = await context?.simulate('https://render.docstudio.invalid/document.html');
    expect(document).toMatchObject({ action: 'fulfill', status: 200 });
    expect(document?.headers?.['content-security-policy']).toBe(DOCUMENT_CSP);
    expect(DOCUMENT_CSP).toContain("default-src 'none'");
    expect(DOCUMENT_CSP).toContain("script-src 'none'");
    for (const url of [
      'https://evil.example/x.png',
      'http://127.0.0.1:8080/admin',
      'file:///etc/passwd',
      'https://render.docstudio.invalid/other',
      'ftp://x/y',
    ]) {
      expect((await context?.simulate(url))?.action, url).toBe('abort');
    }
    expect(logs).toHaveLength(1);
    expect(Object.keys(logs[0] ?? {}).sort()).toEqual(['bytes', 'id', 'ms', 'pages', 'status']);
    expect(JSON.stringify(logs)).not.toContain('Secret');
  });
  it('passes the icon registry through to the rendered HTML', async () => {
    const icons = createIconRegistry();
    icons.register('check', { elements: [{ tag: 'circle', attrs: { cx: 5, cy: 5, r: 4 } }] });
    const icon = {
      kind: 'icon',
      id: 'i',
      style: {},
      name: 'check',
      size: 5,
      strokeWidth: 2,
      mirror: 'auto',
    };
    const { service, browsers } = fixture({}, { icons });
    const result = await service.render({ rdt: rdt([icon]) });
    expect(result.ok).toBe(true);
    expect(browsers[0]?.lastHtml).toContain('<circle cx="5" cy="5" r="4"/>');
    const { service: without, browsers: browsersWithout } = fixture();
    await without.render({ rdt: rdt([icon]) });
    expect(browsersWithout[0]?.lastHtml).not.toContain('<circle');
  });
  it('passes header and footer templates to Chromium', async () => {
    const { service, browsers } = fixture();
    const tree = rdt([text], {
      footer: {
        height: 8,
        children: [{ kind: 'pageNumber', id: 'p', style: {}, format: '{n}/{total}' }],
      },
    });
    expect((await service.render({ rdt: tree })).ok).toBe(true);
    expect(browsers[0]?.lastPdfOptions?.displayHeaderFooter).toBe(true);
    expect(browsers[0]?.lastPdfOptions?.footerTemplate).toContain('totalPages');
    expect(browsers[0]?.lastPdfOptions?.headerTemplate).toBe('<span></span>');
  });
  it('rejects invalid requests before launching a browser', async () => {
    const { service, browsers } = fixture();
    for (const input of [null, {}, { rdt: {} }, { rdt: rdt(), extra: 1 }]) {
      const result = await service.render(input);
      expect(result).toMatchObject({ ok: false, status: 400 });
    }
    expect(browsers).toHaveLength(0);
  });
  it('embeds assets from the resolver and blocks unresolvable ones', async () => {
    const { service, browsers } = fixture(
      {},
      {
        assets: {
          resolve: (id) =>
            id === 'logo' ? { kind: 'bytes', mime: 'image/png', bytes: png } : undefined,
        },
      },
    );
    const tree = rdt([
      { kind: 'image', id: 'i', style: {}, src: 'asset:logo' },
      { kind: 'image', id: 'j', style: {}, src: 'asset:missing' },
    ]);
    const result = await service.render({ rdt: tree });
    expect(result.ok).toBe(true);
    expect(browsers[0]?.lastHtml).toContain('src="data:image/png;base64,');
    expect(browsers[0]?.lastHtml.match(/<img/g)?.length).toBe(1);
  });
  it('limits concurrency and queue length', async () => {
    const { service, browsers } = fixture(
      { gate: true },
      { limits: { concurrency: 2, queueSize: 2 } },
    );
    const jobs = Array.from({ length: 6 }, () => service.render({ rdt: rdt([text]) }));
    await sleep(30);
    expect(service.stats()).toMatchObject({ running: 2, queued: 2 });
    const overflow = await Promise.all(jobs.slice(4));
    expect(overflow.map((r) => (r.ok ? 200 : r.status))).toEqual([429, 429]);
    expect(overflow[0]).toMatchObject({ diagnostics: [{ code: 'PDF_QUEUE_FULL' }] });
    for (let i = 0; i < 6; i += 1) {
      browsers[0]?.release();
      await sleep(5);
    }
    const done = await Promise.all(jobs.slice(0, 4));
    expect(done.every((r) => r.ok)).toBe(true);
    expect(browsers[0]?.maxRunning).toBe(2);
    expect(service.stats()).toMatchObject({ running: 0, queued: 0 });
  });
  it('times out a hung job, closes its context and recycles the browser', async () => {
    const { service, browsers } = fixture({ hang: true }, { limits: { jobTimeoutMs: 50 } });
    const first = await service.render({ rdt: rdt([text]) });
    expect(first).toMatchObject({ ok: false, status: 504, diagnostics: [{ code: 'PDF_TIMEOUT' }] });
    expect(browsers[0]?.contextsClosed).toBe(1);
    await sleep(20);
    expect(browsers[0]?.closed).toBe(true);
    await service.render({ rdt: rdt([text]) });
    expect(browsers).toHaveLength(2);
  });
  it('recovers from a crashed page and a disconnected browser', async () => {
    const crashing = fixture({ crash: true });
    expect(await crashing.service.render({ rdt: rdt([text]) })).toMatchObject({
      ok: false,
      status: 500,
      diagnostics: [{ code: 'PDF_RENDER_FAILED' }],
    });
    await sleep(20);
    expect(crashing.browsers[0]?.closed).toBe(true);
    const flaky = fixture();
    await flaky.service.render({ rdt: rdt([text]) });
    const first = flaky.browsers[0];
    if (first !== undefined) first.connected = false;
    expect((await flaky.service.render({ rdt: rdt([text]) })).ok).toBe(true);
    expect(flaky.browsers).toHaveLength(2);
    expect(flaky.service.stats().launches).toBe(2);
  });
  it('maps launch and render failures without leaking internal messages', async () => {
    const launch = await fixture({ failLaunch: true }).service.render({ rdt: rdt([text]) });
    expect(launch).toMatchObject({
      ok: false,
      status: 500,
      diagnostics: [{ code: 'PDF_RENDER_FAILED' }],
    });
    const failing = await fixture({ failPdf: true }).service.render({ rdt: rdt([text]) });
    expect(JSON.stringify(failing)).not.toContain('secret');
    expect(failing).toMatchObject({ ok: false, status: 500 });
  });
  it('refuses oversized output and non-PDF output', async () => {
    const big = await fixture({}, { limits: { maxPdfBytes: 10 } }).service.render({
      rdt: rdt([text]),
    });
    expect(big).toMatchObject({ ok: false, status: 413, diagnostics: [{ code: 'PDF_TOO_LARGE' }] });
    const html = await fixture({
      pdf: new TextEncoder().encode('<html>not a pdf at all'),
    }).service.render({ rdt: rdt([text]) });
    expect(html).toMatchObject({ ok: false, status: 500 });
    const huge = await fixture({}, { limits: { maxRequestChars: 50 } }).service.render({
      rdt: rdt([text]),
    });
    expect(huge).toMatchObject({ ok: false, status: 413 });
  });
  it('recycles the browser after the configured number of jobs', async () => {
    const { service, browsers } = fixture({}, { limits: { recycleAfterJobs: 2, concurrency: 1 } });
    for (let i = 0; i < 3; i += 1) await service.render({ rdt: rdt([text]) });
    await sleep(10);
    expect(browsers).toHaveLength(2);
    expect(browsers[0]?.closed).toBe(true);
  });
  it('shuts down cleanly: queued jobs are refused, running jobs finish, the browser closes', async () => {
    const { service, browsers } = fixture(
      { gate: true },
      { limits: { concurrency: 1, queueSize: 4 } },
    );
    const running = service.render({ rdt: rdt([text]) });
    await sleep(20);
    const queued = service.render({ rdt: rdt([text]) });
    await sleep(5);
    const closing = service.close();
    expect(await queued).toMatchObject({
      ok: false,
      status: 503,
      diagnostics: [{ code: 'PDF_UNAVAILABLE' }],
    });
    browsers[0]?.release();
    expect((await running).ok).toBe(true);
    await closing;
    expect(browsers[0]?.closed).toBe(true);
    expect(await service.render({ rdt: rdt([text]) })).toMatchObject({ ok: false, status: 503 });
  });
});

function call(
  port: number,
  options: { method?: string; headers?: Record<string, string>; body?: string | Buffer },
): Promise<{
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: Buffer;
}> {
  return new Promise((resolve, reject) => {
    const req = request(
      { host: '127.0.0.1', port, method: options.method ?? 'POST', headers: options.headers ?? {} },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          });
        });
      },
    );
    req.on('error', reject);
    req.end(options.body);
  });
}

describe('page region layout handoff', () => {
  const regionDoc = rdt([text], {
    header: { height: 10, children: [text] },
    regions: [
      { id: 'letterhead', slot: 'header', show: 'first', height: 50, gap: 0, children: [text] },
    ],
  });

  it('matches what core.marginsByKind computes for this document', () => {
    if (!isRdt(regionDoc)) throw new Error('fixture is not a valid resolved document tree');
    const margins = marginsByKind(regionDoc, new Map());
    expect(margins).toEqual({
      first: { top: 50, bottom: 0 },
      odd: { top: 10, bottom: 0 },
      even: { top: 10, bottom: 0 },
    });
  });

  it('passes the server computed, kind specific margins into the rendered html', async () => {
    const { service, browsers } = fixture({ realPdfPages: 1 });
    const result = await service.render({ rdt: regionDoc });
    expect(result.ok).toBe(true);
    const html = browsers[0]?.htmlByUrl.get('https://render.docstudio.invalid/document.html') ?? '';
    expect(html).toContain('@page{size:210mm 297mm;margin:25mm 15mm 15mm 15mm}');
    expect(html).toContain('@page :first{margin-top:65mm;margin-bottom:15mm}');
    expect(html).toContain('@page :right{margin-top:25mm;margin-bottom:15mm}');
  });

  it('completes the full furniture overlay and returns a valid merged PDF', async () => {
    const { service, browsers } = fixture({ realPdfPages: 2 });
    const result = await service.render({ rdt: regionDoc });
    expect(result).toMatchObject({ ok: true, pages: 2 });
    if (!result.ok) throw new Error('expected success');
    expect(isPdf(result.pdf)).toBe(true);
    expect(countPages(result.pdf)).toBe(2);
    expect(browsers[0]?.lastPdfOptions?.displayHeaderFooter).toBe(false);
  });

  it('fails with PDF_FURNITURE_MISMATCH when the furniture page count differs from the body', async () => {
    const { service } = fixture({ realPdfPages: 2, realFurniturePdfPages: 3 });
    const result = await service.render({ rdt: regionDoc });
    expect(result).toMatchObject({
      ok: false,
      status: 500,
      diagnostics: [{ code: 'PDF_FURNITURE_MISMATCH' }],
    });
  });

  it('measures an auto height region and reserves the measured space', async () => {
    const autoDoc = rdt([text], {
      regions: [
        { id: 'sub', slot: 'subheader', show: 'all', height: 'auto', gap: 0, children: [text] },
      ],
    });
    const measuredPx = 192;
    const measuredMm = measuredPx / (96 / 25.4);
    const { service, browsers } = fixture({
      realPdfPages: 1,
      furnitureHeightsPx: new Map([['sub', measuredPx]]),
    });
    const result = await service.render({ rdt: autoDoc });
    expect(result.ok).toBe(true);
    const html = browsers[0]?.htmlByUrl.get('https://render.docstudio.invalid/document.html') ?? '';
    expect(html).toContain(
      `@page{size:210mm 297mm;margin:${String(15 + measuredMm)}mm 15mm 15mm 15mm}`,
    );
  });

  it('without server computed margins, falls back to the "all" show winner for every kind', () => {
    const direct = render(regionDoc, { target: 'pdf' });
    expect(direct.pdf?.furniture).toBeDefined();
    expect(direct.html).toContain('@page{size:210mm 297mm;margin:25mm 15mm 15mm 15mm}');
    expect(direct.html).toContain('@page :first{margin-top:25mm;margin-bottom:15mm}');
    expect(direct.html).toContain('@page :right{margin-top:25mm;margin-bottom:15mm}');
  });

  it('leaves a document without page regions on the unaffected, template based path', async () => {
    const { service, browsers } = fixture();
    const result = await service.render({ rdt: rdt([text]) });
    expect(result.ok).toBe(true);
    expect(browsers[0]?.lastPdfOptions?.headerTemplate).toBe('<span></span>');
  });
});

describe('http handler', () => {
  async function withServer<T>(
    work: (port: number) => Promise<T>,
    handlerOptions: Parameters<typeof createPdfHttpServer>[1] = {},
    browserOptions: FakeBrowserOptions = {},
    serviceOptions: Partial<PdfServiceOptions> = {},
  ): Promise<T> {
    const { service } = fixture(browserOptions, serviceOptions);
    const server = createPdfHttpServer(service, handlerOptions);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const address = server.address();
      if (address === null || typeof address === 'string') throw new Error('no address');
      return await work(address.port);
    } finally {
      await new Promise<void>((resolve) =>
        server.close(() => {
          resolve();
        }),
      );
      await service.close();
    }
  }
  const json = { 'content-type': 'application/json' };
  it('serves PDFs with the page count and hardening headers', async () => {
    await withServer(async (port) => {
      const response = await call(port, {
        headers: json,
        body: JSON.stringify({ rdt: rdt([text]) }),
      });
      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('application/pdf');
      expect(response.headers['x-docstudio-pages']).toBe('3');
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(isPdf(new Uint8Array(response.body))).toBe(true);
    });
  });
  it('rejects wrong methods, types, bodies and sizes with diagnostics', async () => {
    await withServer(
      async (port) => {
        expect((await call(port, { method: 'GET' })).status).toBe(405);
        expect(
          (await call(port, { headers: { 'content-type': 'text/plain' }, body: 'x' })).status,
        ).toBe(415);
        const bad = await call(port, { headers: json, body: '{nope' });
        expect(bad.status).toBe(400);
        expect(JSON.parse(bad.body.toString())).toMatchObject({
          ok: false,
          diagnostics: [{ code: 'INVALID_PDF_REQUEST' }],
        });
        const invalid = await call(port, { headers: json, body: '{}' });
        expect(invalid.status).toBe(400);
        const big = await call(port, { headers: json, body: 'x'.repeat(2000) });
        expect(big.status).toBe(413);
      },
      { maxBodyBytes: 1000 },
    );
  });
  it('supports authorization and maps service failures', async () => {
    await withServer(
      async (port) => {
        expect((await call(port, { headers: json, body: '{}' })).status).toBe(401);
        const ok = await call(port, {
          headers: { ...json, authorization: 'Bearer t' },
          body: JSON.stringify({ rdt: rdt([text]) }),
        });
        expect(ok.status).toBe(504);
        expect(JSON.parse(ok.body.toString())).toMatchObject({
          diagnostics: [{ code: 'PDF_TIMEOUT' }],
        });
      },
      { authorize: (headers) => headers['authorization'] === 'Bearer t' },
      { hang: true },
      { limits: { jobTimeoutMs: 50 } },
    );
  });
});
