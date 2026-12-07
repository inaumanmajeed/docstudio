import { PDFDocument } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { loadPdfLib, overlayFurniture } from './pdf-lib.js';

async function onePagePdf(mark: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont('Helvetica');
  page.drawText(mark, { x: 10, y: 10, size: 12, font });
  return doc.save();
}

describe('loadPdfLib', () => {
  it('loads the real, installed optional peer', async () => {
    const lib = await loadPdfLib();
    expect(lib).toBeDefined();
    expect(typeof lib?.PDFDocument.load).toBe('function');
  });
});

describe('overlayFurniture', () => {
  it('merges a furniture page onto the matching body page and keeps the body page count', async () => {
    const lib = await loadPdfLib();
    if (lib === undefined) throw new Error('pdf-lib did not load');
    const body = await onePagePdf('body');
    const furniture = await onePagePdf('furniture');
    const merged = await overlayFurniture(lib, body, furniture);
    const mergedDoc = await PDFDocument.load(merged);
    expect(mergedDoc.getPageCount()).toBe(1);
  });

  it('merges a multi page body with a matching multi page furniture document', async () => {
    const lib = await loadPdfLib();
    if (lib === undefined) throw new Error('pdf-lib did not load');
    const bodyDoc = await PDFDocument.create();
    const furnitureDoc = await PDFDocument.create();
    for (let i = 0; i < 3; i += 1) {
      bodyDoc.addPage([595, 842]).drawRectangle({ x: 0, y: 0, width: 1, height: 1 });
      furnitureDoc.addPage([595, 842]).drawRectangle({ x: 0, y: 0, width: 1, height: 1 });
    }
    const merged = await overlayFurniture(lib, await bodyDoc.save(), await furnitureDoc.save());
    const mergedDoc = await PDFDocument.load(merged);
    expect(mergedDoc.getPageCount()).toBe(3);
  });
});
