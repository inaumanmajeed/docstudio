import type { Browser } from 'playwright';
import {
  compile,
  render,
  renderDocument,
  type AssetResolver,
  type Diagnostic,
} from '../../../src/index.js';
import { loadPdf, pageText, rasterize } from '../../lib/pdf-inspect.js';
import { renderPdf, withBrowser } from '../../lib/pdf.js';
import { finish, newResult, record, saveArtifact, type GateResult } from '../../lib/result.js';
import { createAssets } from './assets.js';
import { CAPABILITIES, verifySources } from './capabilities.js';
import { dischargeData, dischargeTemplate } from './discharge.js';
import { buildFontRegistry } from './fonts.js';
import type { Obj } from './nodes.js';
import { prescriptionData, prescriptionTemplate } from './prescription.js';

const GATE = 'phase-7-s3';
const EMPTY_TEMPLATE = '<span></span>';
const ARABIC = /[\u0600-\u06ff\ufb50-\ufefc]/;

interface CaseReport {
  readonly name: string;
  readonly pages: number;
  readonly renderMs: number;
  readonly errors: number;
  readonly warnings: number;
  readonly headerOnEveryPage: boolean;
  readonly pageNumbersCorrect: boolean;
  readonly urduTextExtracted: boolean;
}

function summarize(diagnostics: readonly Diagnostic[]): string {
  const counts = new Map<string, number>();
  for (const entry of diagnostics) {
    const key = `${entry.severity}:${entry.code}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([key, count]) => `${key} x${String(count)}`).join(', ');
}

async function renderCase(
  browser: Browser,
  result: GateResult,
  name: string,
  template: Obj,
  data: Obj,
  headerMarker: string,
  assets: AssetResolver,
): Promise<CaseReport> {
  const fonts = buildFontRegistry();
  const compiled = compile({ template, data });
  if (compiled.tree === undefined) {
    record(result, `${name} compiles`, false, summarize(compiled.diagnostics));
    return {
      name,
      pages: 0,
      renderMs: 0,
      errors: 1,
      warnings: 0,
      headerOnEveryPage: false,
      pageNumbersCorrect: false,
      urduTextExtracted: false,
    };
  }
  const rendered = render(compiled.tree, { target: 'pdf', fonts, assets, title: name, lang: 'en' });
  const diagnostics = [...compiled.diagnostics, ...rendered.diagnostics];
  const errors = diagnostics.filter((entry) => entry.severity === 'error').length;
  const warnings = diagnostics.filter((entry) => entry.severity === 'warning').length;
  record(result, `${name} diagnostics`, errors === 0 && warnings === 0, summarize(diagnostics));
  saveArtifact(GATE, `${name}-diagnostics.json`, `${JSON.stringify(diagnostics, null, 2)}\n`);
  saveArtifact(GATE, `${name}.html`, rendered.html);
  const layout = rendered.pdf;
  const hasTemplates =
    layout !== undefined &&
    (layout.headerTemplate !== undefined || layout.footerTemplate !== undefined);
  const { pdf: bytes, renderMs } = await renderPdf(browser, rendered.html, {
    preferCSSPageSize: true,
    printBackground: true,
    displayHeaderFooter: hasTemplates,
    tagged: true,
    headerTemplate: layout?.headerTemplate ?? EMPTY_TEMPLATE,
    footerTemplate: layout?.footerTemplate ?? EMPTY_TEMPLATE,
  });
  saveArtifact(GATE, `${name}.pdf`, bytes);
  const pdf = await loadPdf(bytes);
  let headerOnEveryPage = true;
  let pageNumbersCorrect = true;
  let urduTextExtracted = false;
  for (let page = 1; page <= pdf.pageCount; page += 1) {
    const text = await pageText(pdf, page);
    if (!text.includes(headerMarker)) headerOnEveryPage = false;
    if (!new RegExp(`Page\\s*${String(page)}\\s*of\\s*${String(pdf.pageCount)}`).test(text)) {
      pageNumbersCorrect = false;
    }
    if (ARABIC.test(text)) urduTextExtracted = true;
    const raster = await rasterize(pdf, page, 110);
    saveArtifact(GATE, `${name}-page-${String(page)}.png`, raster.png);
  }
  record(
    result,
    `${name} header repeats on every page`,
    headerOnEveryPage,
    `${String(pdf.pageCount)} pages`,
  );
  record(result, `${name} page x of y is correct`, pageNumbersCorrect);
  record(result, `${name} Urdu text present in the text layer`, urduTextExtracted);
  return {
    name,
    pages: pdf.pageCount,
    renderMs: Math.round(renderMs),
    errors,
    warnings,
    headerOnEveryPage,
    pageNumbersCorrect,
    urduTextExtracted,
  };
}

function probes(result: GateResult, assets: AssetResolver): void {
  const scalar = renderDocument(
    {
      schemaVersion: '1.0.0',
      body: [
        {
          id: 'list',
          type: 'repeater',
          source: { path: 'lines' },
          children: [{ id: 'line', type: 'text', content: [{ path: '$parent' }] }],
        },
      ],
    },
    { lines: ['alpha', 'beta'] },
    { target: 'print' },
  );
  record(
    result,
    'probe: repeater can read a bare string item',
    scalar.html.includes('alpha'),
    scalar.html.includes('alpha')
      ? 'item value rendered'
      : 'item value is not reachable, data must be reshaped to objects',
  );

  const photo: Obj = {
    schemaVersion: '1.0.0',
    body: [{ id: 'photo', type: 'image', src: 'asset:photo-slot', alt: 'Photo' }],
  };
  const bytesA = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
  const bytesB = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 2]);
  const make = (bytes: Uint8Array): AssetResolver => ({
    resolve: (id) =>
      id === 'photo-slot' ? { kind: 'bytes', mime: 'image/png', bytes } : assets.resolve(id),
  });
  const first = renderDocument(photo, {}, { target: 'print', assets: make(bytesA) });
  const second = renderDocument(photo, {}, { target: 'print', assets: make(bytesB) });
  record(
    result,
    'probe: one asset id can resolve to different bytes per render',
    first.html !== second.html && first.html.includes('data:image/png'),
    'workaround for a bound image source; not possible per repeater row',
  );

  const dataSrc = renderDocument(
    {
      schemaVersion: '1.0.0',
      body: [{ id: 'photo', type: 'image', src: { path: 'photoUrl' }, alt: 'Photo' }],
    },
    { photoUrl: 'https://example.com/a.png' },
    { target: 'print' },
  );
  record(
    result,
    'probe: image source accepts an expression',
    dataSrc.ok,
    dataSrc.ok ? 'accepted' : 'rejected by the schema',
  );

  const watermark = renderDocument(
    { schemaVersion: '1.0.0', config: { page: { watermark: 'DRAFT' } }, body: [] },
    {},
    { target: 'print' },
  );
  record(
    result,
    'probe: page watermark option',
    watermark.ok,
    watermark.ok ? 'accepted' : 'rejected by the schema',
  );

  const firstOnly = renderDocument(
    {
      schemaVersion: '1.0.0',
      page: { header: { height: 10, show: 'first', children: [] } },
      body: [],
    },
    {},
    { target: 'print' },
  );
  record(
    result,
    'probe: header display rule (first page only)',
    firstOnly.ok,
    firstOnly.ok ? 'accepted' : 'rejected by the schema',
  );

  const numbering = renderDocument(
    {
      schemaVersion: '1.0.0',
      body: [{ id: 'n', type: 'pageNumber', format: '{n}', numbering: 'roman' }],
    },
    {},
    { target: 'print' },
  );
  record(
    result,
    'probe: page number style option',
    numbering.ok,
    numbering.ok ? 'accepted' : 'rejected by the schema',
  );

  const rich = renderDocument(
    {
      schemaVersion: '1.0.0',
      body: [
        {
          id: 't',
          type: 'text',
          content: ['Label: ', { text: 'bold run', style: { fontWeight: 'bold' } }],
        },
      ],
    },
    {},
    { target: 'print' },
  );
  record(
    result,
    'probe: styled run inside a text node',
    rich.ok,
    rich.ok ? 'accepted' : 'rejected by the schema',
  );

  const sideBorder = renderDocument(
    {
      schemaVersion: '1.0.0',
      body: [
        {
          id: 's',
          type: 'stack',
          children: [],
          style: { border: { width: 0.3, sides: ['start'] } },
        },
      ],
    },
    {},
    { target: 'print' },
  );
  record(
    result,
    'probe: border on selected sides',
    sideBorder.ok,
    sideBorder.ok ? 'accepted' : 'rejected by the schema',
  );

  const upper = renderDocument(
    {
      schemaVersion: '1.0.0',
      body: [{ id: 't', type: 'text', content: ['x'], style: { textTransform: 'uppercase' } }],
    },
    {},
    { target: 'print' },
  );
  record(
    result,
    'probe: text transform style',
    upper.ok,
    upper.ok ? 'accepted' : 'rejected by the schema',
  );
}

async function main(): Promise<void> {
  const result = newResult(GATE);
  const assets = createAssets();
  const reports = await withBrowser(async (browser) => {
    const rx = await renderCase(
      browser,
      result,
      'prescription',
      prescriptionTemplate,
      prescriptionData(5),
      'Dr. Amelia Hart',
      assets,
    );
    const rxLong = await renderCase(
      browser,
      result,
      'prescription-long',
      prescriptionTemplate,
      prescriptionData(32),
      'Dr. Amelia Hart',
      assets,
    );
    const ds = await renderCase(
      browser,
      result,
      'discharge',
      dischargeTemplate,
      dischargeData(6, 3),
      'Discharge Summary',
      assets,
    );
    const dsLong = await renderCase(
      browser,
      result,
      'discharge-long',
      dischargeTemplate,
      dischargeData(34, 22),
      'Discharge Summary',
      assets,
    );
    return [rx, rxLong, ds, dsLong];
  });
  probes(result, assets);
  for (const report of reports) {
    result.metrics[`${report.name}.pages`] = report.pages;
    result.metrics[`${report.name}.renderMs`] = report.renderMs;
    result.metrics[`${report.name}.errors`] = report.errors;
    result.metrics[`${report.name}.warnings`] = report.warnings;
  }
  const missing = verifySources();
  record(result, 'capability matrix source files exist', missing.length === 0, missing.join(', '));
  saveArtifact(GATE, 'capabilities.json', `${JSON.stringify(CAPABILITIES, null, 2)}\n`);
  finish(result);
  process.exit(0);
}

await main();
