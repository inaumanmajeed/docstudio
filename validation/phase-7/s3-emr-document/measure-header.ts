import { compile, render } from '../../../src/index.js';
import { loadPdf, rasterize } from '../../lib/pdf-inspect.js';
import { renderPdf, withBrowser } from '../../lib/pdf.js';
import { finish, newResult, record, saveArtifact } from '../../lib/result.js';

const GATE = 'phase-7-s3-header-offset';
const DPI = 200;
const EMPTY_TEMPLATE = '<span></span>';

function template(margin: number, height: number, blockHeight: number) {
  return {
    schemaVersion: '1.0.0',
    config: { page: { size: 'A4', margins: margin } },
    page: {
      header: {
        height,
        children: [
          {
            id: 'block',
            type: 'shape',
            shape: 'rect',
            fill: '#000000',
            width: 30,
            height: blockHeight,
          },
        ],
      },
    },
    body: [{ id: 'body', type: 'shape', shape: 'rect', fill: '#ff0000', width: 30, height: 10 }],
  };
}

async function firstBlackRowMm(bytes: Buffer, margin: number): Promise<number> {
  const pdf = await loadPdf(bytes);
  const raster = await rasterize(pdf, 1, DPI);
  const left = Math.floor((margin / 25.4) * DPI) + 20;
  for (let y = 0; y < raster.height; y += 1) {
    const o = (y * raster.width + left) * 4;
    if ((raster.rgba[o] ?? 255) < 40 && (raster.rgba[o + 1] ?? 255) < 40) {
      saveArtifact(GATE, `probe-${String(margin)}-${String(bytes.length)}.png`, raster.png);
      return (y / DPI) * 25.4;
    }
  }
  return -1;
}

async function measure(margin: number, height: number, blockHeight: number): Promise<number> {
  const compiled = compile({ template: template(margin, height, blockHeight), data: {} });
  if (compiled.tree === undefined) throw new Error('did not compile');
  const rendered = render(compiled.tree, { target: 'pdf' });
  const layout = rendered.pdf;
  const bytes = await withBrowser(async (browser) => {
    const { pdf } = await renderPdf(browser, rendered.html, {
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: layout?.headerTemplate ?? EMPTY_TEMPLATE,
      footerTemplate: layout?.footerTemplate ?? EMPTY_TEMPLATE,
    });
    return pdf;
  });
  return firstBlackRowMm(bytes, margin);
}

async function control(topMargin: number): Promise<number> {
  const header =
    '<style>html,body{margin:0;padding:0;-webkit-print-color-adjust:exact}</style><div style="padding:0"><div style="width:30mm;height:12mm;background:#000"></div></div>';
  const bytes = await withBrowser(async (browser) => {
    const { pdf } = await renderPdf(browser, '<!doctype html><body></body>', {
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: header,
      footerTemplate: EMPTY_TEMPLATE,
      margin: { top: `${String(topMargin)}mm`, bottom: '10mm', left: '5mm', right: '5mm' },
    });
    return pdf;
  });
  return firstBlackRowMm(bytes, 5);
}

const result = newResult(GATE);
for (const [margin, height] of [
  [4, 20],
  [8.5, 20],
  [15, 20],
  [8.5, 40],
] as const) {
  const top = await measure(margin, height, 12);
  const offset = top - margin;
  const key = `margin${String(margin)}.height${String(height)}`;
  result.metrics[`${key}.headerTopMm`] = Number(top.toFixed(1));
  result.metrics[`${key}.offsetFromMarginMm`] = Number(offset.toFixed(1));
  record(
    result,
    `DocStudio header block starts at the page margin (margin ${String(margin)} mm, height ${String(height)} mm)`,
    Math.abs(offset) < 1,
    `top ${top.toFixed(1)} mm, offset ${offset.toFixed(1)} mm`,
  );
}
const controlTop = await control(28.5);
result.metrics['control.headerTopMm'] = Number(controlTop.toFixed(1));
record(
  result,
  'control: Chromium places template content below the page top even with no padding',
  Math.abs(controlTop - 5.3) < 0.8,
  `block top ${controlTop.toFixed(1)} mm with zero padding and a 28.5 mm top margin`,
);
finish(result);
console.log(JSON.stringify(result.metrics, null, 2));
