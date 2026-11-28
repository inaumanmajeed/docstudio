import { createServer } from 'node:http';
import { createDiagnostic, type Diagnostic } from '../core/index.js';
import type { PdfService } from './types.js';

export interface HttpRequestLike {
  readonly method?: string | undefined;
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
  readonly socket: { destroy(): void };
  on(event: 'data', listener: (chunk: Uint8Array) => void): unknown;
  on(event: 'end' | 'error', listener: () => void): unknown;
}

export interface HttpResponseLike {
  readonly headersSent: boolean;
  setHeader(name: string, value: string): unknown;
  writeHead(status: number, headers?: Record<string, string>): unknown;
  end(body?: string | Uint8Array): unknown;
  once(event: 'finish', listener: () => void): unknown;
}

export interface HttpServerLike {
  listen(port: number, host: string, listener?: () => void): unknown;
  close(listener?: () => void): unknown;
  address(): string | { readonly port: number } | null;
}

export interface HandlerOptions {
  readonly maxBodyBytes?: number;
  readonly authorize?: (
    headers: Readonly<Record<string, string | string[] | undefined>>,
  ) => boolean;
}

function send(
  response: HttpResponseLike,
  status: number,
  diagnostics: readonly Diagnostic[],
): void {
  const body = JSON.stringify({ ok: false, diagnostics });
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  response.end(body);
}

function problem(status: number, message: string, response: HttpResponseLike): void {
  send(response, status, [createDiagnostic('INVALID_PDF_REQUEST', 'error', message, '')]);
}

function concat(chunks: readonly Uint8Array[], size: number): Uint8Array {
  const all = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.length;
  }
  return all;
}

export function readBytes(
  request: HttpRequestLike,
  maxBytes: number,
): Promise<Uint8Array | undefined> {
  return new Promise((resolve) => {
    const chunks: Uint8Array[] = [];
    let size = 0;
    let done = false;
    const finish = (value: Uint8Array | undefined): void => {
      if (done) return;
      done = true;
      resolve(value);
    };
    request.on('data', (chunk) => {
      if (done) return;
      size += chunk.length;
      if (size > maxBytes) {
        finish(undefined);
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      finish(concat(chunks, size));
    });
    request.on('error', () => {
      finish(undefined);
    });
  });
}

async function readBody(request: HttpRequestLike, maxBytes: number): Promise<string | undefined> {
  const bytes = await readBytes(request, maxBytes);
  return bytes === undefined ? undefined : new TextDecoder().decode(bytes);
}

export function createPdfHandler(
  service: PdfService,
  options: HandlerOptions = {},
): (request: HttpRequestLike, response: HttpResponseLike) => void {
  const maxBodyBytes = options.maxBodyBytes ?? 20 * 1024 * 1024;
  const handle = async (request: HttpRequestLike, response: HttpResponseLike): Promise<void> => {
    if (options.authorize?.(request.headers) === false) {
      response.writeHead(401, { 'cache-control': 'no-store' });
      response.end();
      return;
    }
    if (request.method !== 'POST') {
      response.writeHead(405, { allow: 'POST', 'cache-control': 'no-store' });
      response.end();
      return;
    }
    const type = request.headers['content-type'];
    if (typeof type !== 'string' || !type.toLowerCase().startsWith('application/json')) {
      problem(415, 'the content type must be application/json', response);
      return;
    }
    const text = await readBody(request, maxBodyBytes);
    if (text === undefined) {
      send(response, 413, [
        createDiagnostic('PDF_TOO_LARGE', 'error', 'the request body is too large', ''),
      ]);
      return;
    }
    let input: unknown;
    try {
      input = JSON.parse(text);
    } catch {
      problem(400, 'the request body is not valid JSON', response);
      return;
    }
    const result = await service.render(input);
    if (!result.ok) {
      send(response, result.status, result.diagnostics);
      return;
    }
    response.writeHead(200, {
      'content-type': 'application/pdf',
      'content-length': String(result.pdf.length),
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'x-docstudio-pages': String(result.pages),
    });
    response.end(result.pdf);
  };
  return (request, response) => {
    handle(request, response).catch(() => {
      if (!response.headersSent)
        send(response, 500, [
          createDiagnostic('PDF_RENDER_FAILED', 'error', 'the request could not be handled', ''),
        ]);
      else response.end();
    });
  };
}

export function createPdfHttpServer(
  service: PdfService,
  options: HandlerOptions = {},
): HttpServerLike {
  return createServer(createPdfHandler(service, options));
}
