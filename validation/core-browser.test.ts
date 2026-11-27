import { build } from 'esbuild';
import { chromium } from 'playwright';
import { describe, expect, it } from 'vitest';
import { hashValue, validateTemplateStructure } from '../src/core/index.js';
import { corruptFirstChild } from '../src/core/json-test-helpers.fixture.js';
import { generateTemplate } from '../src/core/template-generator.fixture.js';

const ORIGIN = 'https://csp.docstudio.test/';
const STRICT_CSP = "default-src 'none'; script-src 'unsafe-inline'";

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

describe('core in a browser without a backend', () => {
  it('runs under a strict CSP with the network blocked and matches Node exactly', async () => {
    const bundle = await bundleCore();
    const valid = generateTemplate(3).template;
    const invalid = corruptFirstChild(valid);
    const expected = JSON.stringify([
      validateTemplateStructure(valid),
      validateTemplateStructure(invalid),
      hashValue(valid),
    ]);
    const page = `<!doctype html><html><body>
<script>window.evalProbe = (() => { try { new Function('return 1')(); return 'ran'; } catch (e) { return e.name; } })();</script>
<script>${bundle}</script>
<script>
try {
  window.coreResult = JSON.stringify([
    DocStudioCore.validateTemplateStructure(${JSON.stringify(valid)}),
    DocStudioCore.validateTemplateStructure(${JSON.stringify(invalid)}),
    DocStudioCore.hashValue(${JSON.stringify(valid)}),
  ]);
} catch (e) { window.coreError = String(e && e.message); }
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
            contentType: 'text/html',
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

      expect(await tab.evaluate('window.evalProbe')).toBe('EvalError');
      expect(await tab.evaluate('window.coreError')).toBeUndefined();
      expect(pageErrors).toEqual([]);
      expect(await tab.evaluate('window.coreResult')).toBe(expected);
      expect(requests).toEqual([ORIGIN]);
    } finally {
      await browser.close();
    }
  }, 60_000);
});
