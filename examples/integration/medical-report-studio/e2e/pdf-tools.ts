import { writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

export interface PdfPage {
  readonly text: string;
}

export interface PdfSummary {
  readonly pages: readonly PdfPage[];
  readonly header: string;
}

export async function readPdf(bytes: Uint8Array): Promise<PdfSummary> {
  const doc = await getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: false,
    verbosity: 0,
  }).promise;
  const pages: PdfPage[] = [];
  for (let number = 1; number <= doc.numPages; number += 1) {
    const page = await doc.getPage(number);
    const content = await page.getTextContent();
    const text = content.items
      .flatMap((item) => ('str' in item ? [item.str] : []))
      .join(' ')
      .replace(/\s+/g, ' ');
    pages.push({ text });
  }
  return { pages, header: new TextDecoder().decode(bytes.subarray(0, 5)) };
}

export async function renderPage(bytes: Uint8Array, number: number, file: string): Promise<void> {
  const doc = await getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: false,
    verbosity: 0,
  }).promise;
  const page = await doc.getPage(number);
  const viewport = page.getViewport({ scale: 1.3 });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const context = canvas.getContext('2d');
  await page.render({ canvas: canvas as never, canvasContext: context as never, viewport }).promise;
  writeFileSync(file, canvas.toBuffer('image/png'));
}
