import { join } from 'node:path';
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
<style>html, body { margin: 0; height: 100%; font: 13px/1.45 ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: #f2f4f7; } #root { height: calc(100% - 48px); } .host-bar { display: flex; gap: 8px; align-items: center; height: 48px; padding: 0 12px; box-sizing: border-box; background: #101828; color: #d0d5dd; } .host-bar button { height: 28px; padding: 0 12px; border: 1px solid #475467; border-radius: 6px; background: #1d2939; color: #f9fafb; font: inherit; font-weight: 500; cursor: pointer; } .host-bar button:hover { background: #344054; } .host-bar button:focus-visible { outline: 2px solid #8098f9; outline-offset: 1px; } .host-bar [role=status] { margin-inline-start: auto; font-size: 12px; color: #98a2b3; }</style>
</head>
<body>
<div id="root"></div>
<script src="/app.js"></script>
</body>
</html>`;

let bundle: Promise<string> | undefined;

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
    if (serveApp && request.method === 'GET' && (path === '/' || path === '/app.js')) {
      const respond = async (): Promise<void> => {
        const body = path === '/' ? PAGE : await (options.appBundle ?? appBundle)();
        response.writeHead(200, {
          'content-type':
            path === '/' ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8',
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          'content-security-policy':
            "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-src 'self' blob: about:",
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
