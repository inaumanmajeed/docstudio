import { createCanvas } from '@napi-rs/canvas';
import { getDocument, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

export interface TextItem {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface LoadedPdf {
  readonly doc: PDFDocumentProxy;
  readonly pageCount: number;
}

export async function loadPdf(bytes: Buffer): Promise<LoadedPdf> {
  const doc = await getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: false,
    verbosity: 0,
  }).promise;
  return { doc, pageCount: doc.numPages };
}

export async function pageSizePt(pdf: LoadedPdf, pageNumber: number): Promise<[number, number]> {
  const page = await pdf.doc.getPage(pageNumber);
  const [x0, y0, x1, y1] = page.view;
  return [(x1 ?? 0) - (x0 ?? 0), (y1 ?? 0) - (y0 ?? 0)];
}

export async function pageItems(pdf: LoadedPdf, pageNumber: number): Promise<TextItem[]> {
  const page = await pdf.doc.getPage(pageNumber);
  const content = await page.getTextContent();
  const items: TextItem[] = [];
  for (const raw of content.items) {
    if (!('str' in raw) || raw.str.length === 0) continue;
    const transform: unknown = raw.transform;
    const at = (index: number): number => {
      if (!Array.isArray(transform)) return 0;
      const value: unknown = transform[index];
      return typeof value === 'number' ? value : 0;
    };
    const width: unknown = raw.width;
    const height: unknown = raw.height;
    items.push({
      text: raw.str,
      x: at(4),
      y: at(5),
      width: typeof width === 'number' ? width : 0,
      height: typeof height === 'number' ? height : 0,
    });
  }
  return items;
}

export async function pageText(pdf: LoadedPdf, pageNumber: number): Promise<string> {
  const items = await pageItems(pdf, pageNumber);
  return items.map((i) => i.text).join(' ');
}

export function groupLines(items: readonly TextItem[], tolerance = 2): TextItem[][] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: TextItem[][] = [];
  for (const item of sorted) {
    const last = lines[lines.length - 1];
    const lastY = last?.[0]?.y;
    if (last !== undefined && lastY !== undefined && Math.abs(lastY - item.y) <= tolerance) {
      last.push(item);
    } else {
      lines.push([item]);
    }
  }
  return lines.map((l) => l.sort((a, b) => a.x - b.x));
}

export interface Raster {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8ClampedArray;
  readonly png: Buffer;
}

export async function rasterize(pdf: LoadedPdf, pageNumber: number, dpi: number): Promise<Raster> {
  const page = await pdf.doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: dpi / 72 });
  const width = Math.ceil(viewport.width);
  const height = Math.ceil(viewport.height);
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  await page.render({ canvasContext: context as never, viewport, canvas: canvas as never }).promise;
  const image = context.getImageData(0, 0, width, height);
  return { width, height, rgba: image.data, png: canvas.toBuffer('image/png') };
}

export interface FontReport {
  readonly baseFonts: string[];
  readonly allSubsetEmbedded: boolean;
  readonly fontFileStreams: number;
}

export function fontReport(bytes: Buffer): FontReport {
  const text = bytes.toString('latin1');
  const names = new Set<string>();
  for (const m of text.matchAll(/\/BaseFont\s*\/([^\s/<>[\]()]+)/g)) {
    if (m[1] !== undefined) names.add(m[1]);
  }
  const fontFileStreams = [...text.matchAll(/\/FontFile[23]?\s+\d+\s+0\s+R/g)].length;
  const baseFonts = [...names].sort();
  return {
    baseFonts,
    allSubsetEmbedded: baseFonts.length > 0 && baseFonts.every((n) => /^[A-Z]{6}\+/.test(n)),
    fontFileStreams,
  };
}
