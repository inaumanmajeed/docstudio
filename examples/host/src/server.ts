import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildDocsBundle } from './docs-bundle.js';
import { DOCS_CSS } from './docs/docs-css.js';
import type { FontRegistry } from '../../../src/render/index.js';
import {
  createFileStorage,
  createHostHandler,
  createPdfService,
  launchPlaywright,
  type BrowserLike,
  type HostHandler,
  type HostRequestLike,
  type PdfService,
  type ServiceLimits,
  type Storage,
} from '../../../src/server/index.js';
import type { HttpResponseLike } from '../../../src/server/index.js';

const root = join(import.meta.dirname, '..', '..', '..');

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DocStudio host example</title>
<style>html, body { margin: 0; height: 100%; font: 13px/1.45 ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: #f2f4f7; } #root { height: calc(100% - 48px); } .host-bar { display: flex; gap: 8px; align-items: center; height: 48px; padding: 0 12px; box-sizing: border-box; background: #101828; color: #d0d5dd; overflow-x: auto; scrollbar-width: none; }
.host-bar button, .host-bar a { flex: none; white-space: nowrap; } .host-bar button { height: 28px; padding: 0 12px; border: 1px solid #475467; border-radius: 6px; background: #1d2939; color: #f9fafb; font: inherit; font-weight: 500; cursor: pointer; } .host-bar button:hover { background: #344054; } .host-bar button:focus-visible { outline: 2px solid #8098f9; outline-offset: 1px; } .host-bar a { color: #d0d5dd; font-size: 13px; text-decoration: none; border: 1px solid #475467; border-radius: 6px; padding: 4px 12px; } .host-bar a:hover { background: #344054; color: #fff; } .host-bar [role=status] { margin-inline-start: auto; font-size: 12px; color: #98a2b3; }</style>
</head>
<body>
<div id="root"></div>
<script src="/app.js"></script>
</body>
</html>`;

const DOCS_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DocStudio docs</title>
<style>${DOCS_CSS}</style>
</head>
<body>
<div id="root"></div>
<script src="/docs.js"></script>
</body>
</html>`;

const ASSET_TYPES: Readonly<Record<string, string>> = {
  png: 'image/png',
  json: 'application/json; charset=utf-8',
  svg: 'image/svg+xml',
};

let bundle: Promise<string> | undefined;
let docsBundle: Promise<string> | undefined;

async function buildAppBundle(): Promise<string> {
  const { build } = await import('esbuild');
  const result = await build({
    entryPoints: [join(root, 'examples/host/src/app.tsx')],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    jsx: 'automatic',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
  });
  return result.outputFiles.map((file) => file.text).join('\n');
}

function docsAppBundle(): Promise<string> {
  if (process.env['DOCSTUDIO_HOST_CACHE'] === '1') {
    docsBundle ??= buildDocsBundle();
    return docsBundle;
  }
  return buildDocsBundle();
}

function appBundle(): Promise<string> {
  if (process.env['DOCSTUDIO_HOST_CACHE'] === '1') {
    bundle ??= buildAppBundle();
    return bundle;
  }
  return buildAppBundle();
}

export interface ExampleHostOptions {
  readonly directory: string;
  readonly fonts?: FontRegistry;
  readonly limits?: Partial<ServiceLimits>;
  readonly launchBrowser?: () => Promise<BrowserLike>;
  readonly authorize?: (request: HostRequestLike) => boolean | Promise<boolean>;
  readonly serveApp?: boolean;
  readonly appBundle?: () => Promise<string>;
  readonly docsBundle?: () => Promise<string>;
}

export interface ExampleHost {
  readonly handler: HostHandler;
  readonly storage: Storage;
  readonly pdf: PdfService;
  close(): Promise<void>;
}

export async function createExampleHost(options: ExampleHostOptions): Promise<ExampleHost> {
  const storage = await createFileStorage({ directory: options.directory });
  const pdf = createPdfService({
    launchBrowser: options.launchBrowser ?? (() => launchPlaywright()),
    ...(options.fonts === undefined ? {} : { fonts: options.fonts }),
    ...(options.limits === undefined ? {} : { limits: options.limits }),
  });
  const api = createHostHandler({
    storage,
    pdf,
    ...(options.authorize === undefined ? {} : { authorize: options.authorize }),
    ready: async () => (await storage.templates.list()).ok,
  });
  const serveApp = options.serveApp ?? true;
  const handler: HostHandler = (request: HostRequestLike, response: HttpResponseLike): void => {
    const path = (request.url ?? '').split('?')[0];
    if (
      serveApp &&
      request.method === 'GET' &&
      path !== undefined &&
      (path === '/docs' || path.startsWith('/docs/') || path === '/docs.js')
    ) {
      const respond = async (): Promise<void> => {
        const assetMatch = /^\/docs\/assets\/([A-Za-z0-9._-]+\.(png|json|svg))$/.exec(path);
        const headers = {
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          'content-security-policy':
            "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
        };
        if (path.startsWith('/docs/assets/') && assetMatch === null) {
          response.writeHead(404, { 'cache-control': 'no-store' });
          response.end();
          return;
        }
        if (assetMatch !== null) {
          const name = assetMatch[1] ?? '';
          const bytes = await readFile(join(root, 'docs', 'center', 'assets', name));
          response.writeHead(200, {
            ...headers,
            'content-type': ASSET_TYPES[assetMatch[2] ?? ''] ?? 'application/octet-stream',
          });
          response.end(bytes);
          return;
        }
        const script = path === '/docs.js';
        const body = script ? await (options.docsBundle ?? docsAppBundle)() : DOCS_PAGE;
        response.writeHead(200, {
          ...headers,
          'content-type': script ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8',
        });
        response.end(body);
      };
      respond().catch(() => {
        response.writeHead(404, { 'cache-control': 'no-store' });
        response.end();
      });
      return;
    }
    if (serveApp && request.method === 'GET' && (path === '/' || path === '/app.js')) {
      const respond = async (): Promise<void> => {
        const body = path === '/' ? PAGE : await (options.appBundle ?? appBundle)();
        response.writeHead(200, {
          'content-type':
            path === '/' ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8',
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          'content-security-policy':
            "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-src 'self' blob: about:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
        });
        response.end(body);
      };
      respond().catch(() => {
        response.writeHead(500, { 'cache-control': 'no-store' });
        response.end();
      });
      return;
    }
    api(request, response);
  };
  return {
    handler,
    storage,
    pdf,
    close: () => pdf.close(),
  };
}
