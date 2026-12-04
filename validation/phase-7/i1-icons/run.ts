import { loadPdf, pageText, rasterize } from '../../lib/pdf-inspect.js';
import { renderPdf, withBrowser } from '../../lib/pdf.js';
import { finish, newResult, record, saveArtifact } from '../../lib/result.js';

const GATE = 'phase-7-i1-icons';

const ICONS: Readonly<Record<string, string>> = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  alert:
    '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
};

function icon(
  name: string,
  sizeMm: number,
  color: string,
  strokeWidth: number,
  mirror: boolean,
): string {
  const flip = mirror ? 'transform:scaleX(-1);' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${String(sizeMm)}mm" height="${String(sizeMm)}mm" fill="none" stroke="${color}" stroke-width="${String(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="${flip}display:inline-block;vertical-align:middle">${ICONS[name] ?? ''}</svg>`;
}

function page(withIcons: boolean, direction: 'ltr' | 'rtl'): string {
  const marks = withIcons
    ? `${icon('check', 10, '#15803d', 2, false)}${icon('arrow', 10, '#1d4ed8', 3, direction === 'rtl')}${icon('alert', 10, '#b91c1c', 1, false)}`
    : '';
  return `<!doctype html><html dir="${direction}"><head><meta charset="utf-8"><style>@page{size:A4;margin:20mm}html{font:12pt Helvetica,Arial,sans-serif}</style></head><body><p>Icon spike ${marks} text after the icons</p></body></html>`;
}

const result = newResult(GATE);
await withBrowser(async (browser) => {
  const withIcons = await renderPdf(browser, page(true, 'ltr'), {
    preferCSSPageSize: true,
    printBackground: true,
  });
  const plain = await renderPdf(browser, page(false, 'ltr'), {
    preferCSSPageSize: true,
    printBackground: true,
  });
  const rtl = await renderPdf(browser, page(true, 'rtl'), {
    preferCSSPageSize: true,
    printBackground: true,
  });
  saveArtifact(GATE, 'icons-ltr.pdf', withIcons.pdf);
  saveArtifact(GATE, 'icons-rtl.pdf', rtl.pdf);
  const raw = withIcons.pdf.toString('latin1');
  record(
    result,
    'icons add no raster image to the PDF',
    !raw.includes('/Subtype /Image') && !raw.includes('/Subtype/Image'),
  );
  const doc = await loadPdf(withIcons.pdf);
  const plainDoc = await loadPdf(plain.pdf);
  const text = await pageText(doc, 1);
  record(
    result,
    'the text around the icons is extracted unchanged',
    text.includes('Icon spike') && text.includes('text after the icons'),
    text.slice(0, 80),
  );
  record(result, 'the page count is unchanged', doc.pageCount === plainDoc.pageCount);

  const view = async (pdf: Buffer) => {
    const raster = await rasterize(await loadPdf(pdf), 1, 200);
    const counts = { green: 0, blue: 0, red: 0 };
    let arrowLeft = Number.POSITIVE_INFINITY;
    let arrowRight = -1;
    const blueColumns: number[] = [];
    for (let y = 0; y < raster.height; y += 1) {
      for (let x = 0; x < raster.width; x += 1) {
        const at = (y * raster.width + x) * 4;
        const r = raster.rgba[at] ?? 255;
        const g = raster.rgba[at + 1] ?? 255;
        const b = raster.rgba[at + 2] ?? 255;
        if (g > r + 40 && g > b + 40) counts.green += 1;
        if (b > r + 80 && b > g + 40) {
          counts.blue += 1;
          arrowLeft = Math.min(arrowLeft, x);
          arrowRight = Math.max(arrowRight, x);
          blueColumns[x] = (blueColumns[x] ?? 0) + 1;
        }
        if (r > g + 80 && r > b + 80) counts.red += 1;
      }
    }
    const middle = (arrowLeft + arrowRight) / 2;
    let leftInk = 0;
    let rightInk = 0;
    blueColumns.forEach((ink, x) => {
      if (x < middle) leftInk += ink;
      else rightInk += ink;
    });
    return { counts, arrowLeft, arrowRight, width: raster.width, leftInk, rightInk };
  };
  const ltr = await view(withIcons.pdf);
  record(
    result,
    'each icon prints in its own colour',
    ltr.counts.green > 100 && ltr.counts.blue > 100 && ltr.counts.red > 50,
    JSON.stringify(ltr.counts),
  );
  record(
    result,
    'a thicker stroke prints more ink than a thinner one',
    ltr.counts.blue > ltr.counts.red,
    `blue ${String(ltr.counts.blue)} red ${String(ltr.counts.red)}`,
  );
  const mirrored = await view(rtl.pdf);
  record(
    result,
    'the arrowhead points right in LTR and left in RTL',
    ltr.rightInk > ltr.leftInk && mirrored.leftInk > mirrored.rightInk,
    `ltr left ${String(ltr.leftInk)} right ${String(ltr.rightInk)}; rtl left ${String(mirrored.leftInk)} right ${String(mirrored.rightInk)}`,
  );
  record(
    result,
    'icons sit at the right end of an RTL line',
    mirrored.arrowLeft > ltr.width / 2,
    `arrow x ${String(mirrored.arrowLeft)}..${String(mirrored.arrowRight)} of ${String(ltr.width)}`,
  );
});
finish(result);
