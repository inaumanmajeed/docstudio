import { createServer } from 'node:http';
import { join } from 'node:path';
import { build } from 'esbuild';

const root = join(import.meta.dirname, '..', '..', '..');
const port = Number(process.env['PORT'] ?? 4173);

async function bundle(): Promise<string> {
  const result = await build({
    entryPoints: [join(root, 'examples/playground/src/app.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    logLevel: 'silent',
  });
  return result.outputFiles.map((file) => file.text).join('\n');
}

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DocStudio core playground</title>
<style>
:root { color-scheme: light dark; --bg: #f7f7f5; --panel: #ffffff; --ink: #1c1c1a; --muted: #6b6b66; --line: #dcdcd6; --ok: #166534; --warn: #92400e; --bad: #991b1b; --accent: #1d4ed8; }
@media (prefers-color-scheme: dark) { :root { --bg: #141413; --panel: #1d1d1b; --ink: #ecece8; --muted: #9a9a94; --line: #33332f; --ok: #4ade80; --warn: #fbbf24; --bad: #f87171; --accent: #7aa2ff; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 14px/1.5 system-ui, sans-serif; }
header, main { max-width: 1280px; margin: 0 auto; padding: 16px; }
h1 { margin: 0 0 4px; font-size: 22px; }
h2 { margin: 0 0 8px; font-size: 16px; }
p { margin: 0 0 8px; color: var(--muted); }
section { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 16px; margin-bottom: 16px; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media (max-width: 800px) { .grid { grid-template-columns: 1fr; } }
label { display: block; font-weight: 600; margin: 8px 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
textarea, pre, select { width: 100%; margin: 0; padding: 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--ink); font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; }
textarea { height: 220px; resize: vertical; }
pre { white-space: pre-wrap; overflow-wrap: anywhere; min-height: 120px; max-height: 520px; overflow: auto; }
pre[data-state="ok"] { border-left: 4px solid var(--ok); }
pre[data-state="warn"] { border-left: 4px solid var(--warn); }
pre[data-state="bad"] { border-left: 4px solid var(--bad); }
.note { font-size: 12px; }
a { color: var(--accent); }
</style>
</head>
<body>
<header>
<h1>DocStudio core playground</h1>
<p>Design. Compose. Render. This page runs the real <code>docstudio/core</code> engine in your browser, with no backend. It is a development fixture for Phase 1 (core engine). The visual designer arrives in Phase 3, and rendering and PDF output in Phase 2, so nothing here draws a document yet.</p>
</header>
<main>
<section>
<h2>1. Template validation</h2>
<p>Edit the template JSON. It is checked against the template schema (structure, closed objects, safe style and asset values) and hashed canonically.</p>
<div class="grid"><div><label for="template">Template JSON</label><textarea id="template" spellcheck="false"></textarea></div><div><label>Result</label><pre id="template-out"></pre></div></div>
</section>
<section>
<h2>2. Expressions</h2>
<p>A declarative expression tree evaluated against your data. No JavaScript is ever executed. Try an unknown function, a bad path such as <code>__proto__.x</code>, or division by zero.</p>
<div class="grid"><div><label for="expression">Expression JSON</label><textarea id="expression" spellcheck="false"></textarea><label for="data">Data JSON</label><textarea id="data" spellcheck="false"></textarea></div><div><label>Result</label><pre id="expression-out"></pre></div></div>
</section>
<section>
<h2>3. Configuration cascade, locks and tokens</h2>
<p>Engine defaults, then application, theme, template, node style and conditional style. Locked paths cannot be overridden below the application. Try a token value such as <code>red; background:url(x)</code> to see injection rejected.</p>
<div class="grid"><div><label for="application">Application configuration</label><textarea id="application" spellcheck="false"></textarea><label for="template-config">Template configuration and named styles</label><textarea id="template-config" spellcheck="false"></textarea><label for="node">Node (styleRef, style, styleWhen)</label><textarea id="node" spellcheck="false"></textarea></div><div><label>Result</label><pre id="config-out"></pre></div></div>
</section>
<section>
<h2>4. Data binding and missing-data policies</h2>
<p>Text made of literals and bindings, bound to your data under one of four policies. <code>blank</code> and <code>placeholder</code> are silent, <code>warn</code> and <code>error</code> report <code>MISSING_DATA</code>. A fallback replaces only a missing value, not <code>null</code> or an empty string. Objects and arrays are the wrong type for text.</p>
<div class="grid"><div><label for="policy">Policy</label><select id="policy"><option>placeholder</option><option>blank</option><option>warn</option><option>error</option></select><label for="segments">Text segments (JSON array of expressions)</label><textarea id="segments" spellcheck="false"></textarea><label for="bind-data">Data JSON</label><textarea id="bind-data" spellcheck="false"></textarea></div><div><label>Result with trace</label><pre id="bind-out"></pre></div></div>
</section>
<p class="note">Read-only fixture. Source: <code>examples/playground</code>.</p>
</main>
<script src="/app.js"></script>
</body>
</html>`;

const server = createServer((request, response) => {
  const url = request.url ?? '/';
  if (url === '/' || url === '/index.html') {
    response.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    });
    response.end(PAGE);
    return;
  }
  if (url === '/app.js') {
    bundle().then(
      (code) => {
        response.writeHead(200, {
          'content-type': 'text/javascript; charset=utf-8',
          'cache-control': 'no-store',
        });
        response.end(code);
      },
      (error: unknown) => {
        response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
        response.end(error instanceof Error ? error.message : 'build failed');
      },
    );
    return;
  }
  response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  response.end('not found');
});

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`DocStudio core playground: http://127.0.0.1:${String(port)}/\n`);
});
