import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { compile } from 'docstudio/core';
import { createPdfService, launchPlaywright } from 'docstudio/server';
import { sampleDataA } from '../src/sample-data.js';
import { sampleTemplate } from '../src/sample-template.js';
import { createDemoIconRegistry } from '../src/icons.js';
import { createDemoAssetResolver } from '../src/demo-assets.js';

const compiled = compile({ template: sampleTemplate, data: sampleDataA });
if (compiled.tree === undefined) {
  console.error('the sample template did not compile');
  for (const entry of compiled.diagnostics) console.error(`  ${entry.severity}: ${entry.message}`);
  process.exit(1);
}

const service = createPdfService({
  launchBrowser: () => launchPlaywright(),
  icons: createDemoIconRegistry(),
  assets: createDemoAssetResolver(),
});

try {
  const result = await service.render({ rdt: compiled.tree });
  if (!result.ok) {
    console.error('PDF generation failed');
    for (const entry of result.diagnostics) console.error(`  ${entry.severity}: ${entry.message}`);
    process.exit(1);
  }
  const outPath = join(import.meta.dirname, '..', 'out', 'sample-report.pdf');
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, result.pdf);
  console.log(`wrote ${outPath}, ${String(result.pages)} pages, ${String(result.pdf.length)} bytes`);
  for (const entry of result.diagnostics) console.log(`  ${entry.severity}: ${entry.message}`);
} finally {
  await service.close();
}
