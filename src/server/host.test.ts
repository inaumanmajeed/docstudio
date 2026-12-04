import { createServer, type Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import type { AssetResolver } from '../render/index.js';
import { createHostHandler, type HostOptions } from './host.js';
import { createMemoryStorage } from './memory-storage.js';
import type { PdfService, ServiceResult } from './types.js';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7, 7]);
const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [{ id: 't', type: 'text', content: ['Hello ', { path: 'name' }] }],
};
const COMPONENT = {
  schemaVersion: '1.0.0',
  body: [{ id: 'c', type: 'text', content: ['card'] }],
};

interface Seen {
  request?: unknown;
  assets?: AssetResolver | undefined;
}

function stubPdf(seen: Seen, result?: ServiceResult): PdfService {
  return {
    render(request, assets) {
      seen.request = request;
      seen.assets = assets;
      return Promise.resolve(
        result ?? {
          ok: true,
          pdf: new TextEncoder().encode('%PDF-1.4 stub'),
          pages: 1,
          diagnostics: [],
        },
      );
    },
    stats: () => ({ running: 0, queued: 0, launches: 0, completed: 0 }),
    close: () => Promise.resolve(),
  };
}

async function dig(response: Response, ...path: string[]): Promise<unknown> {
  let current: unknown = await response.json();
  for (const key of path) {
    if (typeof current !== 'object' || current === null) return undefined;
    current = Reflect.get(current, key);
  }
  return current;
}

function names(value: unknown, key: string): unknown[] {
  return Array.isArray(value)
    ? value.map((entry: unknown): unknown => Reflect.get(Object(entry), key))
    : [];
}

let server: Server | undefined;

afterEach(async () => {
  const current = server;
  server = undefined;
  if (current !== undefined)
    await new Promise<void>((resolve) =>
      current.close(() => {
        resolve();
      }),
    );
});

async function start(
  overrides: Partial<HostOptions> = {},
  seen: Seen = {},
): Promise<{ base: string; storage: ReturnType<typeof createMemoryStorage>; seen: Seen }> {
  const storage = createMemoryStorage();
  const handler = createHostHandler({ storage, pdf: stubPdf(seen), ...overrides });
  server = createServer(handler);
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  return { base: `http://127.0.0.1:${String(port)}`, storage, seen };
}

function json(body: unknown, headers: Record<string, string> = {}): RequestInit {
  return {
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', ...headers },
  };
}

describe('host handler templates', () => {
  it('creates, reads, updates, lists and deletes with revisions', async () => {
    const { base } = await start();
    const created = await fetch(`${base}/api/templates/invoice`, {
      method: 'PUT',
      ...json(TEMPLATE, { 'if-match': '0' }),
    });
    expect(created.status).toBe(200);
    expect(created.headers.get('cache-control')).toBe('no-store');
    expect(created.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await dig(created, 'value', 'revision')).toBe(1);
    const read = await fetch(`${base}/api/templates/invoice`);
    expect(await dig(read, 'value', 'template')).toEqual(TEMPLATE);
    const stale = await fetch(`${base}/api/templates/invoice`, {
      method: 'PUT',
      ...json(TEMPLATE, { 'if-match': '0' }),
    });
    expect(stale.status).toBe(409);
    const updated = await fetch(`${base}/api/templates/invoice`, {
      method: 'PUT',
      ...json(TEMPLATE, { 'if-match': '1' }),
    });
    expect(updated.status).toBe(200);
    const listed = await dig(await fetch(`${base}/api/templates`), 'value');
    expect(names(listed, 'id')).toEqual(['invoice']);
    expect(names(listed, 'revision')).toEqual([2]);
    expect((await fetch(`${base}/api/templates/invoice`, { method: 'DELETE' })).status).toBe(200);
    expect((await fetch(`${base}/api/templates/invoice`)).status).toBe(404);
  });

  it('refuses invalid templates, missing revisions, bad ids, bad JSON and wrong types', async () => {
    const { base } = await start();
    const invalid = await fetch(`${base}/api/templates/a`, {
      method: 'PUT',
      ...json({ schemaVersion: '1.0.0', body: [{ type: 'nope' }] }, { 'if-match': '0' }),
    });
    expect(invalid.status).toBe(400);
    const diagnostics = await dig(invalid.clone(), 'diagnostics');
    expect(await dig(invalid, 'error', 'code')).toBe('INVALID_TEMPLATE');
    expect(Array.isArray(diagnostics) && diagnostics.length > 0).toBe(true);
    expect(
      (await fetch(`${base}/api/templates/a`, { method: 'PUT', ...json(TEMPLATE) })).status,
    ).toBe(400);
    expect(
      (
        await fetch(`${base}/api/templates/${encodeURIComponent('../x')}`, {
          method: 'PUT',
          ...json(TEMPLATE, { 'if-match': '0' }),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await fetch(`${base}/api/templates/a`, {
          method: 'PUT',
          body: '{bad',
          headers: { 'content-type': 'application/json', 'if-match': '0' },
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await fetch(`${base}/api/templates/a`, {
          method: 'PUT',
          body: 'x',
          headers: { 'content-type': 'text/plain', 'if-match': '0' },
        })
      ).status,
    ).toBe(415);
    expect((await fetch(`${base}/api/templates`, { method: 'POST' })).status).toBe(405);
    expect((await fetch(`${base}/api/templates/missing`)).status).toBe(404);
  });

  it('refuses oversized bodies', async () => {
    const { base } = await start({ limits: { maxJsonBytes: 20 } });
    const response = await fetch(`${base}/api/templates/a`, {
      method: 'PUT',
      ...json(TEMPLATE, { 'if-match': '0' }),
    });
    expect(response.status).toBe(413);
  });
});

describe('host handler components', () => {
  it('publishes immutable versions and reads them back', async () => {
    const { base } = await start();
    const request = { name: 'card', version: '1.0.0', notes: 'first', template: COMPONENT };
    const published = await fetch(`${base}/api/components`, { method: 'POST', ...json(request) });
    expect(published.status).toBe(201);
    const again = await fetch(`${base}/api/components`, { method: 'POST', ...json(request) });
    expect(again.status).toBe(409);
    const read = await fetch(`${base}/api/components/card/1.0.0`);
    expect(await dig(read, 'value', 'notes')).toBe('first');
    const listed = await dig(await fetch(`${base}/api/components`), 'value');
    expect(names(listed, 'name')).toEqual(['card']);
    expect((await fetch(`${base}/api/components/card/9.0.0`)).status).toBe(404);
    expect((await fetch(`${base}/api/components/card/1.0.0`, { method: 'DELETE' })).status).toBe(
      405,
    );
  });

  it('refuses malformed publishes and invalid components', async () => {
    const { base } = await start();
    const missing = await fetch(`${base}/api/components`, {
      method: 'POST',
      ...json({ name: 'card' }),
    });
    expect(missing.status).toBe(400);
    const invalid = await fetch(`${base}/api/components`, {
      method: 'POST',
      ...json({
        name: 'card',
        version: '1.0.0',
        notes: '',
        template: { schemaVersion: '1.0.0', body: [{ type: 'nope' }] },
      }),
    });
    expect(invalid.status).toBe(400);
    const badName = await fetch(`${base}/api/components`, {
      method: 'POST',
      ...json({ name: '../x', version: '1.0.0', notes: '', template: COMPONENT }),
    });
    expect(badName.status).toBe(400);
  });
});

describe('host handler assets', () => {
  it('uploads, serves exact bytes with safe headers, lists and deletes', async () => {
    const { base } = await start();
    const put = await fetch(`${base}/api/assets/logo`, {
      method: 'PUT',
      body: PNG,
      headers: { 'content-type': 'image/png' },
    });
    expect(put.status).toBe(201);
    const got = await fetch(`${base}/api/assets/logo`);
    expect(got.headers.get('content-type')).toBe('image/png');
    expect(got.headers.get('x-content-type-options')).toBe('nosniff');
    expect(got.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(Array.from(new Uint8Array(await got.arrayBuffer()))).toEqual(Array.from(PNG));
    const listed = await dig(await fetch(`${base}/api/assets`), 'value');
    expect(names(listed, 'id')).toEqual(['logo']);
    expect((await fetch(`${base}/api/assets/logo`, { method: 'DELETE' })).status).toBe(200);
    expect((await fetch(`${base}/api/assets/logo`)).status).toBe(404);
  });

  it('refuses wrong types, mismatching content and oversized uploads', async () => {
    const { base } = await start({ limits: { maxAssetBytes: 20 } });
    const html = await fetch(`${base}/api/assets/a`, {
      method: 'PUT',
      body: PNG,
      headers: { 'content-type': 'text/html' },
    });
    expect(html.status).toBe(400);
    const mismatch = await fetch(`${base}/api/assets/a`, {
      method: 'PUT',
      body: PNG,
      headers: { 'content-type': 'image/jpeg' },
    });
    expect(mismatch.status).toBe(400);
    const big = await fetch(`${base}/api/assets/a`, {
      method: 'PUT',
      body: new Uint8Array(100),
      headers: { 'content-type': 'image/png' },
    });
    expect(big.status).toBe(413);
  });
});

describe('host handler pdf', () => {
  it('compiles a stored template with its components and data and resolves stored assets', async () => {
    const seen: Seen = {};
    const { base, storage } = await start({}, seen);
    await storage.components.publish({
      name: 'card',
      version: '1.0.0',
      template: COMPONENT,
      notes: '',
      publishedAt: 't',
    });
    await storage.assets.put('logo', { mime: 'image/png', bytes: PNG });
    const template = {
      schemaVersion: '1.0.0',

      imports: [{ alias: 'card', ref: 'card@1.0.0' }],
      body: [
        { id: 't', type: 'text', content: ['Hello ', { path: 'name' }] },
        { id: 'i', type: 'image', src: 'asset:logo', alt: 'logo' },
        { id: 'k', type: 'component', ref: 'card@1.0.0' },
      ],
    };
    await storage.templates.save('doc', template, 0);
    const response = await fetch(`${base}/api/pdf`, {
      method: 'POST',
      ...json({ templateId: 'doc', data: { name: 'Ada' } }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('x-docstudio-pages')).toBe('1');
    expect(new TextDecoder().decode(await response.arrayBuffer())).toContain('%PDF-');
    const serialized = JSON.stringify(seen.request);
    expect(serialized).toContain('Ada');
    expect(serialized).toContain('card');
    expect(seen.assets?.resolve('logo')).toMatchObject({ kind: 'bytes', mime: 'image/png' });
    expect(seen.assets?.resolve('other')).toBeUndefined();
  });

  it('maps service failures and bad requests without internal detail', async () => {
    const seen: Seen = {};
    const failing = stubPdf(seen, {
      ok: false,
      status: 429,
      diagnostics: [],
    });
    const { base, storage } = await start({ pdf: failing }, seen);
    await storage.templates.save('doc', TEMPLATE, 0);
    const busy = await fetch(`${base}/api/pdf`, {
      method: 'POST',
      ...json({ templateId: 'doc', data: { name: 'x' } }),
    });
    expect(busy.status).toBe(429);
    expect(await dig(busy, 'error', 'code')).toBe('PDF_FAILED');
    expect(
      (await fetch(`${base}/api/pdf`, { method: 'POST', ...json({ templateId: 'nope' }) })).status,
    ).toBe(404);
    expect((await fetch(`${base}/api/pdf`, { method: 'POST', ...json({}) })).status).toBe(400);
    expect((await fetch(`${base}/api/pdf`)).status).toBe(405);
  });
});

describe('host handler safety', () => {
  it('requires authorization for the api and not for health', async () => {
    const { base } = await start({
      authorize: (request) => request.headers['authorization'] === 'Bearer ok',
    });
    expect((await fetch(`${base}/api/templates`)).status).toBe(401);
    expect(
      (await fetch(`${base}/api/templates`, { headers: { authorization: 'Bearer ok' } })).status,
    ).toBe(200);
    expect((await fetch(`${base}/healthz`)).status).toBe(200);
  });

  it('reports readiness from the host callback', async () => {
    let ready = false;
    const { base } = await start({ ready: () => ready });
    expect((await fetch(`${base}/readyz`)).status).toBe(503);
    ready = true;
    expect((await fetch(`${base}/readyz`)).status).toBe(200);
  });

  it('keeps internal messages and paths out of error bodies and rejects bad paths', async () => {
    const { base } = await start();
    const response = await fetch(`${base}/api/templates/x`, { method: 'PUT', ...json({}) });
    const text = await response.text();
    expect(text).not.toMatch(/node_modules|\\Users|\/home|at .*\(/);
    expect((await fetch(`${base}/nothing`)).status).toBe(404);
    expect((await fetch(`${base}/api/unknown`)).status).toBe(404);
    expect((await fetch(`${base}/api/templates/%E0%A4%A`)).status).toBe(400);
  });

  it('turns a throwing authorizer into a generic 500', async () => {
    const { base } = await start({
      authorize: () => {
        throw new Error('secret detail at C:\\internal');
      },
    });
    const response = await fetch(`${base}/api/templates`);
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('secret');
  });
});
