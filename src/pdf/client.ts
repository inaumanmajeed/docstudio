import {
  createDiagnostic,
  DIAGNOSTIC_CODES,
  type Diagnostic,
  type DiagnosticCode,
} from '../core/index.js';
import { validatePdfRequest } from './request.js';
import type { FetchLike, PdfClient, PdfClientOptions, PdfResult, ResponseLike } from './types.js';

const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_REQUEST_CHARS = 20 * 1024 * 1024;
const DEFAULT_MAX_RESPONSE_BYTES = 200 * 1024 * 1024;
const HEADER_NAME = /^[A-Za-z0-9-]{1,64}$/;
const HEADER_VALUE = /^[ -~]{0,2048}$/;
const KNOWN_CODES: ReadonlySet<string> = new Set<string>(DIAGNOSTIC_CODES);

function failure(status: number | undefined, diagnostics: readonly Diagnostic[]): PdfResult {
  return { ok: false, status, diagnostics };
}

function single(code: DiagnosticCode, message: string, status?: number): PdfResult {
  return failure(status, [createDiagnostic(code, 'error', message, '')]);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function serverDiagnostics(text: string): readonly Diagnostic[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }
  if (!isRecord(parsed) || !Array.isArray(parsed['diagnostics'])) return [];
  const result: Diagnostic[] = [];
  for (const entry of parsed['diagnostics'].slice(0, 50)) {
    if (!isRecord(entry)) continue;
    const { code, severity, message, path } = entry;
    if (
      typeof code !== 'string' ||
      !KNOWN_CODES.has(code) ||
      typeof message !== 'string' ||
      typeof path !== 'string'
    )
      continue;
    if (severity !== 'error' && severity !== 'warning' && severity !== 'info') continue;
    const known = DIAGNOSTIC_CODES.find((candidate) => candidate === code);
    if (known === undefined) continue;
    result.push(createDiagnostic(known, severity, message.slice(0, 500), path.slice(0, 500)));
  }
  return result;
}

async function readFailure(response: ResponseLike): Promise<PdfResult> {
  let text: string;
  try {
    text = (await response.text()).slice(0, 100_000);
  } catch {
    text = '';
  }
  const diagnostics = serverDiagnostics(text);
  if (diagnostics.length > 0) return failure(response.status, diagnostics);
  return single(
    'PDF_SERVER_ERROR',
    `the PDF service answered with status ${String(response.status)}`,
    response.status,
  );
}

function isResponseLike(value: unknown): value is ResponseLike {
  return (
    isRecord(value) &&
    typeof value['ok'] === 'boolean' &&
    typeof value['status'] === 'number' &&
    typeof value['arrayBuffer'] === 'function' &&
    typeof value['text'] === 'function' &&
    isRecord(value['headers']) &&
    typeof value['headers']['get'] === 'function'
  );
}

function globalFetch(): FetchLike | undefined {
  const candidate: unknown = Reflect.get(globalThis, 'fetch');
  if (typeof candidate !== 'function') return undefined;
  return async (url, init) => {
    const response: unknown = await Reflect.apply(candidate, globalThis, [url, init]);
    if (!isResponseLike(response)) throw new TypeError('fetch did not return a response');
    return response;
  };
}

export function createPdfClient(options: PdfClientOptions): PdfClient {
  const send = options.fetch ?? globalFetch();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRequestChars = options.maxRequestChars ?? DEFAULT_MAX_REQUEST_CHARS;
  const maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
  const extraHeaders: Record<string, string> = {};
  for (const [name, value] of Object.entries(options.headers ?? {})) {
    if (
      HEADER_NAME.test(name) &&
      HEADER_VALUE.test(value) &&
      name.toLowerCase() !== 'content-type'
    ) {
      extraHeaders[name] = value;
    }
  }

  return {
    async render(input): Promise<PdfResult> {
      const validation = validatePdfRequest(input);
      if (validation.request === undefined) return failure(undefined, validation.diagnostics);
      let body: string;
      try {
        body = JSON.stringify(validation.request);
      } catch {
        return single('INVALID_PDF_REQUEST', 'the request cannot be serialized as JSON');
      }
      if (body.length > maxRequestChars) {
        return single(
          'INVALID_PDF_REQUEST',
          `the request is larger than ${String(maxRequestChars)} characters`,
        );
      }
      if (send === undefined) {
        return single(
          'INVALID_PDF_REQUEST',
          'no fetch function is available, pass the fetch option',
        );
      }
      const controller = typeof AbortController === 'undefined' ? undefined : new AbortController();
      const timer = setTimeout(() => {
        controller?.abort();
      }, validation.request.options?.timeoutMs ?? timeoutMs);
      try {
        const response = await send(options.endpoint, {
          method: 'POST',
          headers: {
            ...extraHeaders,
            'content-type': 'application/json',
            accept: 'application/pdf',
          },
          body,
          ...(controller === undefined ? {} : { signal: controller.signal }),
        });
        if (!response.ok) return await readFailure(response);
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength > maxResponseBytes) {
          return single(
            'PDF_SERVER_ERROR',
            'the response is larger than the allowed size',
            response.status,
          );
        }
        const pdf = new Uint8Array(buffer);
        const signature = String.fromCharCode(...pdf.slice(0, 5));
        if (signature !== '%PDF-')
          return single('PDF_SERVER_ERROR', 'the response is not a PDF document', response.status);
        const pagesHeader = response.headers.get('x-docstudio-pages');
        const pages =
          pagesHeader !== null && /^[0-9]{1,6}$/.test(pagesHeader)
            ? Number(pagesHeader)
            : undefined;
        return { ok: true, pdf, pages };
      } catch {
        return single(
          'PDF_TRANSPORT_FAILED',
          controller?.signal.aborted === true
            ? 'the request timed out'
            : 'the request could not be completed',
        );
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
