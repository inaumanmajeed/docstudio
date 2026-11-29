import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { createFontRegistry } from 'docstudio/render';
import { createPdfHandler, createPdfService, launchPlaywright } from 'docstudio/server';

const root = join(import.meta.dirname, '..');
const port = Number(process.env['PORT'] ?? 5174);

async function bundle(): Promise<string> {
  const result = await build({
    entryPoints: [join(root, 'src', 'main.tsx')],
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

const styles = await readFile(join(root, 'src', 'styles.css'), 'utf8');
const script = await bundle();
const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Medical Report Studio</title>
<style>${styles}</style>
</head>
<body>
<div id="root"></div>
<script src="/app.js"></script>
</body>
</html>`;

const require = createRequire(import.meta.url);
const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';

async function fonts(): Promise<ReturnType<typeof createFontRegistry>> {
  const registry = createFontRegistry();
  const manifest = require.resolve('@fontsource/noto-sans/package.json');
  for (const weight of [400, 700]) {
    const file = join(manifest, '..', 'files', `noto-sans-latin-${String(weight)}-normal.woff2`);
    const problem = registry.register({
      family: 'Noto Sans',
      format: 'woff2',
      weight,
      data: new Uint8Array(await readFile(file)),
      unicodeRange: LATIN,
    });
    if (problem !== undefined) throw new Error('font registration failed');
  }
  return registry;
}

const service = createPdfService({
  launchBrowser: () => launchPlaywright(),
  fonts: await fonts(),
  limits: { concurrency: 2, jobTimeoutMs: 60_000 },
});
const pdf = createPdfHandler(service);

const server = createServer((request, response) => {
  const path = (request.url ?? '/').split('?')[0];
  if (request.method === 'POST' && path === '/api/pdf') {
    pdf(request, response);
    return;
  }
  if (request.method === 'GET' && (path === '/' || path === '/app.js')) {
    response.writeHead(200, {
      'content-type': path === '/' ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy':
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-src 'self' blob: about:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
    });
    response.end(path === '/' ? page : script);
    return;
  }
  response.writeHead(404, { 'content-type': 'text/plain' });
  response.end('not found');
});

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`Medical Report Studio at http://127.0.0.1:${String(port)}\n`);
});

async function shutdown(): Promise<void> {
  server.close();
  await service.close();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
