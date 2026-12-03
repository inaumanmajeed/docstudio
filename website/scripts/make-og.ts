import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const root = join(import.meta.dirname, '..');
const shot = readFileSync(
  join(root, 'public', 'screenshots', 'designer-laboratory-report.webp'),
).toString('base64');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0}
body{width:1200px;height:630px;background:#fbfbfa;font-family:Helvetica,Arial,sans-serif;color:#14161a;position:relative;overflow:hidden}
.copy{position:absolute;left:64px;top:64px;width:520px}
.name{font-size:28px;font-weight:700;color:#1e3a5f;letter-spacing:-0.01em}
h1{font-size:58px;line-height:1.05;letter-spacing:-0.035em;margin:28px 0 24px}
p{font-size:24px;line-height:1.4;color:#444b54;margin:0}
.cmd{position:absolute;left:64px;bottom:64px;font-family:Menlo,monospace;font-size:24px;border:1px solid #cdcdc5;border-radius:8px;padding:12px 18px;background:#fff}
.shot{position:absolute;left:620px;top:90px;width:900px;border:1px solid #cdcdc5;border-radius:12px;box-shadow:0 24px 48px -24px rgba(20,22,26,.4)}
</style></head><body>
<div class="copy"><div class="name">DocStudio</div><h1>Professional documents. Built dynamically.</h1><p>Design templates visually, bind JSON, render HTML and PDF.</p></div>
<div class="cmd">npm install docstudio</div>
<img class="shot" src="data:image/webp;base64,${shot}">
</body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(html);
  await page.screenshot({ path: join(root, 'public', 'brand', 'og.png') });
  console.log('wrote og.png');
} finally {
  await browser.close();
}
