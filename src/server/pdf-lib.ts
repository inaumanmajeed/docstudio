import type { PDFDocument } from '@cantoo/pdf-lib';

export interface PdfLibModule {
  readonly PDFDocument: typeof PDFDocument;
}

export async function loadPdfLib(): Promise<PdfLibModule | undefined> {
  try {
    const real = await import('@cantoo/pdf-lib');
    return { PDFDocument: real.PDFDocument };
  } catch {
    return undefined;
  }
}

export async function overlayFurniture(
  pdfLib: PdfLibModule,
  bodyBytes: Uint8Array,
  furnitureBytes: Uint8Array,
): Promise<Uint8Array> {
  const bodyDoc = await pdfLib.PDFDocument.load(bodyBytes);
  const furnitureDoc = await pdfLib.PDFDocument.load(furnitureBytes);
  const embedded = await bodyDoc.embedPdf(furnitureDoc, furnitureDoc.getPageIndices());
  bodyDoc.getPages().forEach((page, index) => {
    const layer = embedded[index];
    if (layer !== undefined) page.drawPage(layer);
  });
  return bodyDoc.save();
}
