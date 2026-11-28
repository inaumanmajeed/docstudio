import {
  compile,
  createDefaultRegistry,
  extractDependencies,
  isJsonValue,
  validateTemplate,
  type ComponentStore,
  type Diagnostic,
  type JsonValue,
} from '../core/index.js';
import { resolverForDocument } from './asset-resolver.js';
import { readBytes, type HttpRequestLike, type HttpResponseLike } from './http.js';
import type { Storage, StorageErrorCode, StorageResult } from './storage.js';
import type { PdfService } from './types.js';

export interface HostRequestLike extends HttpRequestLike {
  readonly url?: string | undefined;
}

export interface HostLimits {
  readonly maxJsonBytes: number;
  readonly maxAssetBytes: number;
  readonly maxComponentDepth: number;
  readonly maxComponents: number;
}

export const DEFAULT_HOST_LIMITS: HostLimits = {
  maxJsonBytes: 10 * 1024 * 1024,
  maxAssetBytes: 5 * 1024 * 1024,
  maxComponentDepth: 8,
  maxComponents: 200,
};

export interface HostOptions {
  readonly storage: Storage;
  readonly pdf: PdfService;
  readonly authorize?: (request: HostRequestLike) => boolean | Promise<boolean>;
  readonly ready?: () => boolean | Promise<boolean>;
  readonly limits?: Partial<HostLimits>;
}

const STATUS: Readonly<Record<StorageErrorCode, number>> = {
  INVALID_ID: 400,
  INVALID_VALUE: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  ALREADY_EXISTS: 409,
  TOO_LARGE: 413,
  LIMIT_EXCEEDED: 429,
  IO_ERROR: 500,
};

const MESSAGES: Readonly<Record<StorageErrorCode, string>> = {
  INVALID_ID: 'the identifier is not valid',
  INVALID_VALUE: 'the value is not valid',
  NOT_FOUND: 'the item was not found',
  CONFLICT: 'the revision is out of date',
  ALREADY_EXISTS: 'the item already exists',
  TOO_LARGE: 'the value is too large',
  LIMIT_EXCEEDED: 'a limit was reached',
  IO_ERROR: 'the storage operation failed',
};

const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sendJson(response: HttpResponseLike, status: number, body: unknown): void {
  response.writeHead(status, {
    ...SECURITY_HEADERS,
    'content-type': 'application/json; charset=utf-8',
  });
  response.end(JSON.stringify(body));
}

function sendError(
  response: HttpResponseLike,
  status: number,
  code: string,
  message: string,
  diagnostics?: readonly Diagnostic[],
): void {
  sendJson(response, status, {
    ok: false,
    error: { code, message },
    ...(diagnostics === undefined ? {} : { diagnostics: diagnostics.slice(0, 50) }),
  });
}

function sendStorageFailure(response: HttpResponseLike, code: StorageErrorCode): void {
  sendError(response, STATUS[code], code, MESSAGES[code]);
}

function reply<T>(response: HttpResponseLike, result: StorageResult<T>, status = 200): void {
  if (!result.ok) {
    sendStorageFailure(response, result.code);
    return;
  }
  sendJson(response, status, { ok: true, value: result.value });
}

function segments(url: string | undefined): readonly string[] | undefined {
  if (url === undefined) return undefined;
  const path = url.split('?')[0] ?? '';
  if (!path.startsWith('/')) return undefined;
  const parts = path.split('/').slice(1);
  if (parts.at(-1) === '') parts.pop();
  const decoded: string[] = [];
  for (const part of parts) {
    try {
      decoded.push(decodeURIComponent(part));
    } catch {
      return undefined;
    }
  }
  return decoded;
}

function header(request: HostRequestLike, name: string): string | undefined {
  const value = request.headers[name];
  return typeof value === 'string' ? value : undefined;
}

function isJsonType(request: HostRequestLike): boolean {
  return (header(request, 'content-type') ?? '').toLowerCase().startsWith('application/json');
}

async function readJson(
  request: HostRequestLike,
  response: HttpResponseLike,
  maxBytes: number,
): Promise<JsonValue | undefined> {
  if (!isJsonType(request)) {
    sendError(response, 415, 'UNSUPPORTED_MEDIA_TYPE', 'the content type must be application/json');
    return undefined;
  }
  const bytes = await readBytes(request, maxBytes);
  if (bytes === undefined) {
    sendError(response, 413, 'TOO_LARGE', MESSAGES.TOO_LARGE);
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    sendError(response, 400, 'INVALID_JSON', 'the body is not valid JSON');
    return undefined;
  }
  if (!isJsonValue(parsed)) {
    sendError(response, 400, 'INVALID_JSON', 'the body is not valid JSON');
    return undefined;
  }
  return parsed;
}

function methodNotAllowed(response: HttpResponseLike, allow: string): void {
  response.writeHead(405, { ...SECURITY_HEADERS, allow });
  response.end();
}

function parseRevision(request: HostRequestLike): number | undefined {
  const raw = header(request, 'if-match');
  if (raw === undefined || !/^[0-9]{1,9}$/.test(raw)) return undefined;
  return Number(raw);
}

async function loadComponents(
  storage: Storage,
  template: JsonValue,
  limits: HostLimits,
): Promise<ComponentStore> {
  const loaded = new Map<string, { template: unknown }>();
  const registry = createDefaultRegistry();
  let level: JsonValue[] = [template];
  for (let depth = 0; depth < limits.maxComponentDepth && level.length > 0; depth += 1) {
    const next: JsonValue[] = [];
    for (const current of level) {
      const checked = validateTemplate(current, { registry, allowProps: true, allowSlots: true });
      if (checked.template === undefined) continue;
      for (const ref of extractDependencies(checked.template, registry)) {
        if (ref.version === undefined) continue;
        if (loaded.has(ref.ref) || loaded.size >= limits.maxComponents) continue;
        const result = await storage.components.get(ref.name, ref.version);
        if (!result.ok) continue;
        loaded.set(ref.ref, { template: result.value.template });
        next.push(result.value.template);
      }
    }
    level = next;
  }
  return {
    get(name, version) {
      return loaded.get(`${name}@${version}`);
    },
  };
}

export type HostHandler = (request: HostRequestLike, response: HttpResponseLike) => void;

export function createHostHandler(options: HostOptions): HostHandler {
  const limits: HostLimits = { ...DEFAULT_HOST_LIMITS, ...options.limits };
  const { storage, pdf } = options;

  const templates = async (
    request: HostRequestLike,
    response: HttpResponseLike,
    rest: readonly string[],
  ): Promise<void> => {
    const method = request.method;
    const id = rest[0];
    if (rest.length === 0) {
      if (method !== 'GET') {
        methodNotAllowed(response, 'GET');
        return;
      }
      reply(response, await storage.templates.list());
      return;
    }
    if (rest.length !== 1 || id === undefined) {
      sendError(response, 404, 'NOT_FOUND', MESSAGES.NOT_FOUND);
      return;
    }
    if (method === 'GET') {
      reply(response, await storage.templates.get(id));
      return;
    }
    if (method === 'DELETE') {
      reply(response, await storage.templates.delete(id));
      return;
    }
    if (method !== 'PUT') {
      methodNotAllowed(response, 'GET, PUT, DELETE');
      return;
    }
    const revision = parseRevision(request);
    if (revision === undefined) {
      sendError(response, 400, 'INVALID_VALUE', 'the if-match header must be the current revision');
      return;
    }
    const body = await readJson(request, response, limits.maxJsonBytes);
    if (body === undefined) return;
    const checked = validateTemplate(body, { registry: createDefaultRegistry() });
    if (!checked.valid) {
      sendError(
        response,
        400,
        'INVALID_TEMPLATE',
        'the template is not valid',
        checked.diagnostics,
      );
      return;
    }
    reply(response, await storage.templates.save(id, body, revision));
  };

  const components = async (
    request: HostRequestLike,
    response: HttpResponseLike,
    rest: readonly string[],
  ): Promise<void> => {
    const method = request.method;
    if (rest.length === 0) {
      if (method === 'GET') {
        reply(response, await storage.components.list());
        return;
      }
      if (method !== 'POST') {
        methodNotAllowed(response, 'GET, POST');
        return;
      }
      const body = await readJson(request, response, limits.maxJsonBytes);
      if (body === undefined) return;
      if (
        !isRecord(body) ||
        typeof body['name'] !== 'string' ||
        typeof body['version'] !== 'string' ||
        typeof body['notes'] !== 'string' ||
        !isJsonValue(body['template'])
      ) {
        sendError(response, 400, 'INVALID_VALUE', 'the request is not a component publish');
        return;
      }
      const checked = validateTemplate(body['template'], {
        registry: createDefaultRegistry(),
        allowProps: true,
        allowSlots: true,
      });
      if (!checked.valid) {
        sendError(
          response,
          400,
          'INVALID_TEMPLATE',
          'the component is not valid',
          checked.diagnostics,
        );
        return;
      }
      reply(
        response,
        await storage.components.publish({
          name: body['name'],
          version: body['version'],
          notes: body['notes'],
          template: body['template'],
          publishedAt: new Date().toISOString(),
        }),
        201,
      );
      return;
    }
    const name = rest[0];
    const version = rest[1];
    if (rest.length !== 2 || name === undefined || version === undefined) {
      sendError(response, 404, 'NOT_FOUND', MESSAGES.NOT_FOUND);
      return;
    }
    if (method !== 'GET') {
      methodNotAllowed(response, 'GET');
      return;
    }
    reply(response, await storage.components.get(name, version));
  };

  const assets = async (
    request: HostRequestLike,
    response: HttpResponseLike,
    rest: readonly string[],
  ): Promise<void> => {
    const method = request.method;
    const id = rest[0];
    if (rest.length === 0) {
      if (method !== 'GET') {
        methodNotAllowed(response, 'GET');
        return;
      }
      reply(response, await storage.assets.list());
      return;
    }
    if (rest.length !== 1 || id === undefined) {
      sendError(response, 404, 'NOT_FOUND', MESSAGES.NOT_FOUND);
      return;
    }
    if (method === 'DELETE') {
      reply(response, await storage.assets.delete(id));
      return;
    }
    if (method === 'GET') {
      const found = await storage.assets.get(id);
      if (!found.ok) {
        sendStorageFailure(response, found.code);
        return;
      }
      response.writeHead(200, {
        ...SECURITY_HEADERS,
        'content-type': found.value.mime,
        'content-length': String(found.value.bytes.length),
        'content-security-policy': "default-src 'none'; sandbox",
      });
      response.end(found.value.bytes);
      return;
    }
    if (method !== 'PUT') {
      methodNotAllowed(response, 'GET, PUT, DELETE');
      return;
    }
    const mime = (header(request, 'content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
    const bytes = await readBytes(request, limits.maxAssetBytes);
    if (bytes === undefined) {
      sendError(response, 413, 'TOO_LARGE', MESSAGES.TOO_LARGE);
      return;
    }
    reply(response, await storage.assets.put(id, { mime, bytes }), 201);
  };

  const render = async (request: HostRequestLike, response: HttpResponseLike): Promise<void> => {
    if (request.method !== 'POST') {
      methodNotAllowed(response, 'POST');
      return;
    }
    const body = await readJson(request, response, limits.maxJsonBytes);
    if (body === undefined) return;
    if (!isRecord(body) || typeof body['templateId'] !== 'string') {
      sendError(response, 400, 'INVALID_VALUE', 'the request must name a template');
      return;
    }
    const stored = await storage.templates.get(body['templateId']);
    if (!stored.ok) {
      sendStorageFailure(response, stored.code);
      return;
    }
    const data: unknown = body['data'] ?? {};
    const componentStore = await loadComponents(storage, stored.value.template, limits);
    const compiled = compile({ template: stored.value.template, data, components: componentStore });
    if (compiled.tree === undefined) {
      sendError(
        response,
        400,
        'INVALID_TEMPLATE',
        'the document could not be compiled',
        compiled.diagnostics,
      );
      return;
    }
    const resolver = await resolverForDocument(storage.assets, compiled.tree);
    const pdfOptions = isRecord(body['options']) ? body['options'] : undefined;
    const result = await pdf.render(
      { rdt: compiled.tree, ...(pdfOptions === undefined ? {} : { options: pdfOptions }) },
      resolver,
    );
    if (!result.ok) {
      sendError(
        response,
        result.status,
        'PDF_FAILED',
        'the document could not be rendered',
        result.diagnostics,
      );
      return;
    }
    response.writeHead(200, {
      ...SECURITY_HEADERS,
      'content-type': 'application/pdf',
      'content-length': String(result.pdf.length),
      'x-docstudio-pages': String(result.pages),
    });
    response.end(result.pdf);
  };

  const handle = async (request: HostRequestLike, response: HttpResponseLike): Promise<void> => {
    const parts = segments(request.url);
    if (parts === undefined) {
      sendError(response, 400, 'INVALID_VALUE', 'the path is not valid');
      return;
    }
    if (parts.length === 1 && (parts[0] === 'healthz' || parts[0] === 'readyz')) {
      if (request.method !== 'GET') {
        methodNotAllowed(response, 'GET');
        return;
      }
      const ready = parts[0] === 'healthz' ? true : (await options.ready?.()) !== false;
      sendJson(response, ready ? 200 : 503, { ok: ready });
      return;
    }
    if (options.authorize !== undefined && !(await options.authorize(request))) {
      response.writeHead(401, SECURITY_HEADERS);
      response.end();
      return;
    }
    if (parts[0] !== 'api') {
      sendError(response, 404, 'NOT_FOUND', MESSAGES.NOT_FOUND);
      return;
    }
    const rest = parts.slice(2);
    const area = parts[1];
    if (area === 'templates') await templates(request, response, rest);
    else if (area === 'components') await components(request, response, rest);
    else if (area === 'assets') await assets(request, response, rest);
    else if (area === 'pdf' && rest.length === 0) await render(request, response);
    else sendError(response, 404, 'NOT_FOUND', MESSAGES.NOT_FOUND);
  };

  return (request, response) => {
    handle(request, response).catch(() => {
      if (!response.headersSent)
        sendError(response, 500, 'INTERNAL', 'the request could not be handled');
      else response.end();
    });
  };
}
