import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { compile } from '../../src/core/index.js';
import { createPdfService, launchPlaywright } from '../../src/server/index.js';

describe('pdf without registered fonts', () => {
  it('uses the same sans family for the body, header and footer', async () => {
    const compiled = compile({
      template: {
        schemaVersion: '1.0.0',
        page: {
          header: { height: 10, children: [{ id: 'h', type: 'text', content: ['HEADER'] }] },
          footer: { height: 10, children: [{ id: 'f', type: 'text', content: ['FOOTER'] }] },
        },
        body: [{ id: 'b', type: 'text', content: ['BODY'] }],
      },
      data: {},
    });
    if (compiled.tree === undefined) throw new Error('did not compile');
    const service = createPdfService({ launchBrowser: () => launchPlaywright() });
    try {
      const result = await service.render({ rdt: compiled.tree });
      if (!result.ok) throw new Error('render failed');
      const doc = await getDocument({ data: new Uint8Array(result.pdf), verbosity: 0 }).promise;
      const content = await (await doc.getPage(1)).getTextContent();
      const families = new Map<string, string>();
      for (const item of content.items) {
        if (!('str' in item) || item.str.trim() === '') continue;
        families.set(item.str, content.styles[item.fontName]?.fontFamily ?? '');
      }
      expect(families.get('BODY')).toBe('sans-serif');
      expect(families.get('HEADER')).toBe('sans-serif');
      expect(families.get('FOOTER')).toBe('sans-serif');
    } finally {
      await service.close();
    }
  });
});
