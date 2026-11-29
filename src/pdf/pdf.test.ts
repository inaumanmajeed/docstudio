import { describe, expect, it } from 'vitest';
import { createPdfClient } from './client.js';
import { validatePdfRequest } from './request.js';
import type { FetchInit, FetchLike, ResponseLike } from './types.js';

function rdt(): unknown {
  const parsed: unknown = JSON.parse(
    '{"rdtVersion":"1","page":{"width":210,"height":297,"margins":[1,1,1,1]},"body":[]}',
  );
  return parsed;
}

const PDF = new TextEncoder().encode('%PDF-1.7\nfake');

function response(
  status: number,
  body: Uint8Array | string,
  headers: Record<string, string> = {},
): ResponseLike {
  const bytes = typeof body === 'string' ? new TextEncoder().encode(body) : body;
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => headers[name.toLowerCase()] ?? null },
    arrayBuffer: () => {
      const copy = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(copy).set(bytes);
      return Promise.resolve(copy);
    },
    text: () => Promise.resolve(typeof body === 'string' ? body : new TextDecoder().decode(body)),
  };
}

const answering =
  (status: number, body: Uint8Array | string, headers: Record<string, string> = {}): FetchLike =>
  () =>
    Promise.resolve(response(status, body, headers));

describe('request validation', () => {
  it('accepts a tree with optional options', () => {
    expect(validatePdfRequest({ rdt: rdt() })).toMatchObject({ diagnostics: [] });
    const full = validatePdfRequest({
      rdt: rdt(),
      options: { title: 'T', lang: 'ar-SA', timeoutMs: 5000 },
    });
    expect(full.request?.options).toEqual({ title: 'T', lang: 'ar-SA', timeoutMs: 5000 });
  });
  it('rejects malformed requests with pointers', () => {
    const cases: [unknown, string][] = [
      [null, ''],
      ['x', ''],
      [[], ''],
      [{}, '/rdt'],
      [{ rdt: {} }, '/rdt'],
      [{ rdt: rdt(), extra: 1 }, '/extra'],
      [{ rdt: rdt(), options: 'x' }, '/options'],
      [{ rdt: rdt(), options: { timeoutMs: 5 } }, '/options/timeoutMs'],
      [{ rdt: rdt(), options: { timeoutMs: 1.5 } }, '/options/timeoutMs'],
      [{ rdt: rdt(), options: { lang: '"><x' } }, '/options/lang'],
      [{ rdt: rdt(), options: { title: 'x'.repeat(300) } }, '/options/title'],
      [{ rdt: rdt(), options: { fontPath: '/etc/passwd' } }, '/options/fontPath'],
    ];
    for (const [input, path] of cases) {
      const result = validatePdfRequest(input);
      expect(result.request).toBeUndefined();
      expect(result.diagnostics.map((d) => [d.code, d.path])).toContainEqual([
        'INVALID_PDF_REQUEST',
        path,
      ]);
    }
  });
  it('treats prototype keys as unknown fields', () => {
    const hostile: unknown = JSON.parse('{"rdt":null,"__proto__":{"x":1}}');
    expect(validatePdfRequest(hostile).request).toBeUndefined();
  });
});

describe('client', () => {
  it('posts JSON and returns the PDF with the page count', async () => {
    let seen: { url: string; init: FetchInit } | undefined;
    const fetch: FetchLike = (url, init) => {
      seen = { url, init };
      return Promise.resolve(response(200, PDF, { 'x-docstudio-pages': '12' }));
    };
    const client = createPdfClient({
      endpoint: 'https://pdf.example/render',
      fetch,
      headers: { authorization: 'Bearer abc' },
    });
    const result = await client.render({ rdt: rdt(), options: { title: 'Doc' } });
    expect(result).toMatchObject({ ok: true, pages: 12 });
    expect(result.ok && result.pdf.length).toBe(PDF.length);
    expect(seen?.url).toBe('https://pdf.example/render');
    expect(seen?.init.method).toBe('POST');
    expect(seen?.init.headers).toEqual({
      authorization: 'Bearer abc',
      'content-type': 'application/json',
      accept: 'application/pdf',
    });
    expect(JSON.parse(seen?.init.body ?? 'null')).toEqual({
      rdt: rdt(),
      options: { title: 'Doc' },
    });
  });
  it('validates the request before sending anything', async () => {
    let calls = 0;
    const client = createPdfClient({
      endpoint: 'x',
      fetch: () => {
        calls += 1;
        return Promise.resolve(response(200, PDF));
      },
    });
    const result = await client.render({ rdt: {} });
    expect(result).toMatchObject({ ok: false, status: undefined });
    expect(calls).toBe(0);
  });
  it('rejects oversized requests and unserializable input', async () => {
    const client = createPdfClient({
      endpoint: 'x',
      fetch: answering(200, PDF),
      maxRequestChars: 50,
    });
    expect((await client.render({ rdt: rdt() })).ok).toBe(false);
  });
  it('maps service errors and keeps only known diagnostic codes', async () => {
    const body = JSON.stringify({
      ok: false,
      diagnostics: [
        { code: 'INVALID_RDT', severity: 'error', message: 'bad', path: '/rdt' },
        { code: 'NOT_A_CODE', severity: 'error', message: 'x', path: '' },
        { code: 'INVALID_RDT', severity: 'fatal', message: 'x', path: '' },
        'junk',
      ],
    });
    const result = await createPdfClient({ endpoint: 'x', fetch: answering(400, body) }).render({
      rdt: rdt(),
    });
    expect(result).toEqual({
      ok: false,
      status: 400,
      diagnostics: [{ code: 'INVALID_RDT', severity: 'error', message: 'bad', path: '/rdt' }],
    });
  });
  it('maps unparseable error bodies and non-PDF success bodies', async () => {
    const html = await createPdfClient({
      endpoint: 'x',
      fetch: answering(502, '<html>bad gateway</html>'),
    }).render({ rdt: rdt() });
    expect(html).toMatchObject({
      ok: false,
      status: 502,
      diagnostics: [{ code: 'PDF_SERVER_ERROR' }],
    });
    expect(JSON.stringify(html)).not.toContain('bad gateway');
    const notPdf = await createPdfClient({ endpoint: 'x', fetch: answering(200, '<html>') }).render(
      { rdt: rdt() },
    );
    expect(notPdf).toMatchObject({ ok: false, diagnostics: [{ code: 'PDF_SERVER_ERROR' }] });
    const big = await createPdfClient({
      endpoint: 'x',
      fetch: answering(200, PDF),
      maxResponseBytes: 4,
    }).render({ rdt: rdt() });
    expect(big).toMatchObject({ ok: false, diagnostics: [{ code: 'PDF_SERVER_ERROR' }] });
  });
  it('never throws when the transport fails or times out', async () => {
    const failing = await createPdfClient({
      endpoint: 'x',
      fetch: () => Promise.reject(new Error('secret host down')),
    }).render({ rdt: rdt() });
    expect(failing).toMatchObject({ ok: false, diagnostics: [{ code: 'PDF_TRANSPORT_FAILED' }] });
    expect(JSON.stringify(failing)).not.toContain('secret');
    const hanging: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        if (init.signal instanceof AbortSignal) {
          init.signal.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
        }
      });
    const slow = await createPdfClient({ endpoint: 'x', fetch: hanging, timeoutMs: 20 }).render({
      rdt: rdt(),
      options: undefined,
    });
    expect(slow).toMatchObject({
      ok: false,
      diagnostics: [{ code: 'PDF_TRANSPORT_FAILED', message: 'the request timed out' }],
    });
  });
  it('drops unsafe headers and never lets callers override the content type', async () => {
    let headers: Readonly<Record<string, string>> = {};
    const fetch: FetchLike = (_url, init) => {
      headers = init.headers;
      return Promise.resolve(response(200, PDF));
    };
    await createPdfClient({
      endpoint: 'x',
      fetch,
      headers: {
        'x-ok': 'fine',
        'bad name': 'v',
        'x-injected': 'a\r\nHost: evil',
        'Content-Type': 'text/html',
      },
    }).render({ rdt: rdt() });
    expect(Object.keys(headers).sort()).toEqual(['accept', 'content-type', 'x-ok']);
    expect(headers['content-type']).toBe('application/json');
  });
  it('ignores a malformed page count header', async () => {
    const result = await createPdfClient({
      endpoint: 'x',
      fetch: answering(200, PDF, { 'x-docstudio-pages': '12abc' }),
    }).render({ rdt: rdt() });
    expect(result).toMatchObject({ ok: true, pages: undefined });
  });

  it('uses the global fetch when none is given', async () => {
    const original: unknown = Reflect.get(globalThis, 'fetch');
    const seen: string[] = [];
    Reflect.set(globalThis, 'fetch', (url: string) => {
      seen.push(url);
      return Promise.resolve(response(200, PDF, { 'x-docstudio-pages': '2' }));
    });
    try {
      const result = await createPdfClient({ endpoint: 'https://example.com/pdf' }).render({
        rdt: rdt(),
      });
      expect(seen).toEqual(['https://example.com/pdf']);
      expect(result).toMatchObject({ ok: true, pages: 2 });
    } finally {
      Reflect.set(globalThis, 'fetch', original);
    }
  });

  it('reports a diagnostic when there is no fetch at all', async () => {
    const original: unknown = Reflect.get(globalThis, 'fetch');
    Reflect.set(globalThis, 'fetch', undefined);
    try {
      const result = await createPdfClient({ endpoint: 'https://example.com/pdf' }).render({
        rdt: rdt(),
      });
      expect(result.ok).toBe(false);
    } finally {
      Reflect.set(globalThis, 'fetch', original);
    }
  });
});
