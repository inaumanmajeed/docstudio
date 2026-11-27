import { chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadPdf, pageText } from '../../validation/lib/pdf-inspect.js';
import { render } from '../../src/render/index.js';
import type { PdfService } from '../../src/server/index.js';
import { compileTree, createTestService, pdfOf, testFonts } from './support.js';

const SOURCE = 'كشف الحساب';
const URDU = 'نور کمپنی';

function tree() {
  return compileTree({
    template: {
      schemaVersion: '1.0.0',
      body: [
        {
          id: 'h',
          type: 'text',
          content: [SOURCE, ' ', { path: 'ur' }, ' Order ', { path: 'order' }],
        },
      ],
    },
    data: { ur: URDU, order: 'A-1042' },
    config: { page: { direction: 'rtl' }, locale: 'ar' },
  });
}

function fold(text: string): string {
  return Array.from(text.normalize('NFKC'))
    .filter((char) => char.trim() !== '' && char.charCodeAt(0) !== 0)
    .join('');
}

let service: PdfService;
beforeAll(() => {
  service = createTestService();
});
afterAll(async () => {
  await service.close();
});

describe('Arabic and Urdu text layer (Phase 2 investigation)', () => {
  it('the service produces tagged PDFs with a structure tree and a language', async () => {
    const raw = (await pdfOf(service, tree())).toString('latin1');
    expect(raw).toMatch(/\/StructTreeRoot/);
    expect(raw).toMatch(/\/MarkInfo/);
    expect(raw).toMatch(/\/Lang/);
  });
  it('without tagging the structure tree and language are absent', async () => {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.setContent(render(tree(), { target: 'pdf', fonts: testFonts() }).html);
      await page.evaluate('document.fonts.ready.then(() => true)');
      const raw = Buffer.from(await page.pdf({ preferCSSPageSize: true })).toString('latin1');
      expect(raw).not.toMatch(/\/StructTreeRoot/);
      expect(raw).not.toMatch(/\/Lang/);
    } finally {
      await browser.close();
    }
  });
  it('keeps Latin and numeric tokens intact in the extracted text', async () => {
    const text = await pageText(await loadPdf(await pdfOf(service, tree())), 1);
    expect(text).toContain('A-1042');
    expect(text).toContain('Order');
  });
  it('documents the remaining limitation: extracted Arabic script is not faithful', async () => {
    const text = await pageText(await loadPdf(await pdfOf(service, tree())), 1);
    const extracted = fold(text);
    expect(
      extracted.includes(fold(SOURCE)),
      'Chromium now round-trips Arabic text: update ADR 0004 and the docs',
    ).toBe(false);
    expect(
      extracted.includes(fold(URDU)),
      'Chromium now round-trips Urdu text: update ADR 0004 and the docs',
    ).toBe(false);
    expect(text.includes(String.fromCharCode(0))).toBe(true);
  });
});
