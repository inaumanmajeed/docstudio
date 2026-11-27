import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { describe, expect, it } from 'vitest';
import { compile } from '../src/core/index.js';

const ORIGIN = 'https://compile.docstudio.test/';
const STRICT_CSP = "default-src 'none'; script-src 'unsafe-inline'";
const CASES = ['invoice', 'flow-report', 'certificate', 'rtl-statement'] as const;

function load(name: string): unknown {
  const parsed: unknown = JSON.parse(
    readFileSync(join(import.meta.dirname, '..', 'tests', 'golden', `${name}.json`), 'utf8'),
  );
  return parsed;
}

async function bundleCore(): Promise<string> {
  const result = await build({
    entryPoints: ['src/core/index.ts'],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'DocStudioCore',
    platform: 'browser',
    logLevel: 'silent',
  });
  return result.outputFiles
    .map((f) => f.text)
    .join('\n')
    .replaceAll('</script', '<\\/script');
}

describe('compile in a browser without a backend', () => {
  it('produces the same trees and hashes as Node for the reference documents', async () => {
    const bundle = await bundleCore();
    const inputs = CASES.map((name) => ({
      name,
      template: load(`${name}.template`),
      data: load(`${name}.data`),
    }));
    const expected = inputs.map((input) => {
      const result = compile({ template: input.template, data: input.data });
      return {
        name: input.name,
        ok: result.ok,
        tree: result.tree,
        meta: result.meta,
        diagnostics: result.diagnostics,
      };
    });
    const page = `<!doctype html><html><head><meta charset="utf-8"></head><body>
<script>${bundle}</script>
<script>
try {
  const inputs = ${JSON.stringify(inputs).replaceAll('</', '<\\/')};
  window.compileResult = JSON.stringify(inputs.map((input) => {
    const result = DocStudioCore.compile({ template: input.template, data: input.data });
    return { name: input.name, ok: result.ok, tree: result.tree, meta: result.meta, diagnostics: result.diagnostics };
  }));
} catch (e) { window.compileError = String(e && e.message); }
</script>
</body></html>`;
    const browser = await chromium.launch();
    try {
      const context = await browser.newContext();
      const requests: string[] = [];
      await context.route('**/*', (route) => {
        const url = route.request().url();
        requests.push(url);
        if (url === ORIGIN) {
          return route.fulfill({
            status: 200,
            contentType: 'text/html; charset=utf-8',
            headers: { 'content-security-policy': STRICT_CSP },
            body: page,
          });
        }
        return route.abort();
      });
      const tab = await context.newPage();
      const pageErrors: string[] = [];
      tab.on('pageerror', (error) => pageErrors.push(error.message));
      await tab.goto(ORIGIN);
      expect(await tab.evaluate('window.compileError')).toBeUndefined();
      expect(pageErrors).toEqual([]);
      const actualText = await tab.evaluate('window.compileResult');
      const actual: unknown = JSON.parse(typeof actualText === 'string' ? actualText : 'null');
      const reference: unknown = JSON.parse(JSON.stringify(expected));
      expect(actual).toEqual(reference);
      expect(requests).toEqual([ORIGIN]);
    } finally {
      await browser.close();
    }
  }, 60_000);
});
