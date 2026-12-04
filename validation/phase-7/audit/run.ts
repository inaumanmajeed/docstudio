import { compile, render } from '../../../src/index.js';
import { loadPdf, pageItems, pageText } from '../../lib/pdf-inspect.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderPdf, withBrowser } from '../../lib/pdf.js';
import { createTestService } from '../../../tests/pdf/support.js';
import { finish, newResult, record, saveArtifact } from '../../lib/result.js';

const GATE = 'phase-7-audit';

function build(template: unknown, data: unknown) {
  const compiled = compile({ template, data });
  if (compiled.tree === undefined)
    throw new Error(JSON.stringify(compiled.diagnostics.slice(0, 3)));
  return { tree: compiled.tree, diagnostics: compiled.diagnostics };
}

const lines = (count: number, prefix: string): string =>
  Array.from({ length: count }, (_, i) => `${prefix}${String(i + 1).padStart(3, '0')}`).join('\n');

const result = newResult(GATE);

await withBrowser(async (browser) => {
  const printDocument = async (name: string, template: unknown, data: unknown) => {
    const { tree } = build(template, data);
    const rendered = render(tree, { target: 'print' });
    const { pdf } = await renderPdf(browser, rendered.html, {
      preferCSSPageSize: true,
      printBackground: true,
    });
    saveArtifact(GATE, `${name}.pdf`, pdf);
    const doc = await loadPdf(pdf);
    let all = '';
    for (let p = 1; p <= doc.pageCount; p += 1) all += ` ${await pageText(doc, p)}`;
    return { pages: doc.pageCount, text: all };
  };

  const tall = await printDocument(
    'tall-row',
    {
      schemaVersion: '1.0.0',
      body: [
        {
          id: 'tb',
          type: 'table',
          source: { path: 'rows' },
          columns: [
            { id: 'a', header: 'A', cell: { path: 'a' } },
            { id: 'b', header: 'B', cell: { path: 'b' }, style: { whiteSpace: 'pre-wrap' } },
          ],
        },
      ],
    },
    {
      rows: [
        { a: 'before', b: 'x' },
        { a: 'tall', b: lines(150, 'TALL') },
        { a: 'after', b: 'y' },
      ],
    },
  );
  const missingTall = Array.from(
    { length: 150 },
    (_, i) => `TALL${String(i + 1).padStart(3, '0')}`,
  ).filter((marker) => !tall.text.includes(marker));
  record(
    result,
    'a table row taller than a page keeps all of its text',
    missingTall.length === 0,
    `${String(tall.pages)} pages, ${String(missingTall.length)} lines missing`,
  );
  record(
    result,
    'rows around a tall row are present',
    tall.text.includes('before') && tall.text.includes('after'),
  );

  const fixedNearEnd = await printDocument(
    'fixed-near-end',
    {
      schemaVersion: '1.0.0',
      body: [
        {
          id: 'fill',
          type: 'text',
          style: { whiteSpace: 'pre-wrap' },
          content: [lines(48, 'FILL')],
        },
        {
          id: 'fx',
          type: 'fixed',
          size: { w: 150, h: 60 },
          children: [
            { id: 'f1', type: 'text', frame: { x: 5, y: 5 }, content: ['FIXED-ONE'] },
            { id: 'f2', type: 'text', frame: { x: 5, y: 50 }, content: ['FIXED-TWO'] },
          ],
        },
        { id: 'tail', type: 'text', content: ['TAIL-TEXT'] },
      ],
    },
    {},
  );
  record(
    result,
    'a fixed region near the page end keeps all of its content',
    fixedNearEnd.text.includes('FIXED-ONE') &&
      fixedNearEnd.text.includes('FIXED-TWO') &&
      fixedNearEnd.text.includes('TAIL-TEXT'),
    `${String(fixedNearEnd.pages)} pages`,
  );

  const rtl = build(
    {
      schemaVersion: '1.0.0',
      config: { page: { direction: 'rtl' }, locale: 'ar' },
      body: [
        {
          id: 'grid',
          type: 'grid',
          columns: ['1fr', '1fr', '1fr'],
          children: [
            { id: 'g1', type: 'text', content: ['GRIDONE'] },
            { id: 'g2', type: 'text', content: ['GRIDTWO'] },
            { id: 'g3', type: 'text', content: ['GRIDTHREE'] },
          ],
        },
        {
          id: 'row',
          type: 'row',
          gap: 5,
          children: [
            { id: 'r1', type: 'text', content: ['ROWONE'] },
            { id: 'r2', type: 'text', content: ['ROWTWO'] },
          ],
        },
        {
          id: 'fx',
          type: 'fixed',
          size: { w: 150, h: 20 },
          children: [{ id: 'f1', type: 'text', frame: { x: 5, y: 5 }, content: ['FIXEDLEFT'] }],
        },
      ],
    },
    {},
  );
  const rendered = render(rtl.tree, { target: 'print' });
  const { pdf } = await renderPdf(browser, rendered.html, {
    preferCSSPageSize: true,
    printBackground: true,
  });
  saveArtifact(GATE, 'rtl-structure.pdf', pdf);
  const doc = await loadPdf(pdf);
  const items = await pageItems(doc, 1);
  const x = (marker: string): number => items.find((i) => i.text.includes(marker))?.x ?? Number.NaN;
  record(
    result,
    'an RTL grid places its first column at the right',
    x('GRIDONE') > x('GRIDTWO') && x('GRIDTWO') > x('GRIDTHREE'),
    `x ${x('GRIDONE').toFixed(0)} ${x('GRIDTWO').toFixed(0)} ${x('GRIDTHREE').toFixed(0)}`,
  );
  record(
    result,
    'an RTL row places its first child at the right',
    x('ROWONE') > x('ROWTWO'),
    `x ${x('ROWONE').toFixed(0)} ${x('ROWTWO').toFixed(0)}`,
  );
  record(
    result,
    'a fixed frame x is measured from the physical left in an RTL page',
    x('FIXEDLEFT') < 150,
    `x ${x('FIXEDLEFT').toFixed(0)}`,
  );

  const service = createTestService();
  try {
    for (const name of ['certificate', 'flow-report', 'invoice', 'rtl-statement']) {
      const read = (suffix: string): unknown => {
        const parsed: unknown = JSON.parse(
          readFileSync(
            join(
              import.meta.dirname,
              '..',
              '..',
              '..',
              'tests',
              'golden',
              `${name}.${suffix}.json`,
            ),
            'utf8',
          ),
        );
        return parsed;
      };
      const { tree } = build(read('template'), read('data'));
      const printHtml = render(tree, { target: 'print' }).html;
      const printed = await renderPdf(browser, printHtml, {
        preferCSSPageSize: true,
        printBackground: true,
      });
      const served = await service.render({ rdt: tree, options: {} });
      if (!served.ok) throw new Error(JSON.stringify(served.diagnostics));
      const printDoc = await loadPdf(printed.pdf);
      const pdfDoc = await loadPdf(Buffer.from(served.pdf));
      const letters = async (doc: typeof printDoc): Promise<string> => {
        let out = '';
        for (let p = 1; p <= doc.pageCount; p += 1) out += await pageText(doc, p);
        return Array.from(out.replace(/[\s\u0600-\u06ff\ufb50-\ufefc]/gu, ''))
          .filter((character) => character.codePointAt(0) !== 0)
          .sort()
          .join('');
      };
      const a = await letters(printDoc);
      const b = await letters(pdfDoc);
      const onlyPrint = Array.from(a).filter((c) => !b.includes(c));
      const onlyPdf = Array.from(b).filter((c) => !a.includes(c));
      record(
        result,
        `${name}: print and PDF targets show the same words and pages`,
        printDoc.pageCount === pdfDoc.pageCount && a === b,
        `pages ${String(printDoc.pageCount)} and ${String(pdfDoc.pageCount)}; characters ${String(a.length)} and ${String(b.length)}; only print: ${onlyPrint.slice(0, 5).join('')}; only pdf: ${onlyPdf.slice(0, 5).join('')}`,
      );
    }
  } finally {
    await service.close();
  }
});

finish(result);
