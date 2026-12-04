import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadPdf, rasterize, type Raster } from '../../validation/lib/pdf-inspect.js';
import type { PdfService } from '../../src/server/index.js';
import { compileTree, createTestService } from './support.js';

const DPI = 150;
const mm = (pixels: number): number => (pixels / DPI) * 25.4;

let service: PdfService;
beforeAll(() => {
  service = createTestService({ concurrency: 2 });
});
afterAll(async () => {
  await service.close();
});

async function raster(template: unknown): Promise<Raster> {
  const tree = compileTree({ template, data: {} });
  const result = await service.render({ rdt: tree, options: {} });
  if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
  return rasterize(await loadPdf(Buffer.from(result.pdf)), 1, DPI);
}

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

function boundsOf(image: Raster, wanted: readonly [number, number, number]): Box | undefined {
  let left = image.width;
  let right = -1;
  let top = image.height;
  let bottom = -1;
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const at = (y * image.width + x) * 4;
      const near = [0, 1, 2].every(
        (channel) => Math.abs((image.rgba[at + channel] ?? 255) - (wanted[channel] ?? 0)) < 40,
      );
      if (!near) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }
  return right < 0
    ? undefined
    : { left: mm(left), right: mm(right), top: mm(top), bottom: mm(bottom) };
}

const RED: readonly [number, number, number] = [255, 0, 0];
const BLUE: readonly [number, number, number] = [0, 0, 255];
const GREEN: readonly [number, number, number] = [0, 170, 0];
const MAGENTA: readonly [number, number, number] = [255, 0, 255];

const sideBox = (id: string, side: string, color: string): Record<string, unknown> => ({
  id,
  type: 'text',
  content: ['box'],
  style: { padding: [6, 6, 6, 6], margin: [0, 0, 8, 0], border: { [side]: { width: 1, color } } },
});

const boxesTemplate = (direction: 'ltr' | 'rtl'): unknown => ({
  schemaVersion: '1.1.0',
  config: { page: { size: 'A4', margins: 15, direction } },
  body: [
    sideBox('t', 'top', '#ff0000'),
    sideBox('e', 'end', '#0000ff'),
    sideBox('b', 'bottom', '#00aa00'),
    sideBox('s', 'start', '#ff00ff'),
  ],
});

describe('border sides in the PDF', () => {
  it('draws each chosen side on its own edge and nowhere else in a left to right page', async () => {
    const image = await raster(boxesTemplate('ltr'));
    const top = boundsOf(image, RED);
    const end = boundsOf(image, BLUE);
    const bottom = boundsOf(image, GREEN);
    const start = boundsOf(image, MAGENTA);
    if (!top || !end || !bottom || !start) throw new Error('a side is missing');
    expect(top.right - top.left).toBeGreaterThan(150);
    expect(top.bottom - top.top).toBeLessThan(1.6);
    expect(bottom.right - bottom.left).toBeGreaterThan(150);
    expect(bottom.bottom - bottom.top).toBeLessThan(1.6);
    expect(end.right - end.left).toBeLessThan(1.6);
    expect(end.bottom - end.top).toBeGreaterThan(10);
    expect(Math.abs(end.right - 195)).toBeLessThan(0.8);
    expect(start.right - start.left).toBeLessThan(1.6);
    expect(Math.abs(start.left - 15)).toBeLessThan(0.8);
  }, 60_000);

  it('puts the start side on the right and the end side on the left in a right to left page', async () => {
    const image = await raster(boxesTemplate('rtl'));
    const end = boundsOf(image, BLUE);
    const start = boundsOf(image, MAGENTA);
    if (!end || !start) throw new Error('a side is missing');
    expect(Math.abs(end.left - 15)).toBeLessThan(0.8);
    expect(Math.abs(start.right - 195)).toBeLessThan(0.8);
    expect(start.right - start.left).toBeLessThan(1.6);
  }, 60_000);

  it('draws only the sides asked for and keeps a full border for documents without sides', async () => {
    const image = await raster({
      schemaVersion: '1.0.0',
      config: { page: { size: 'A4', margins: 15 } },
      body: [
        {
          id: 'one',
          type: 'text',
          content: ['one'],
          style: {
            padding: [6, 6, 6, 6],
            margin: [0, 0, 8, 0],
            border: { width: 1, color: '#ff0000' },
          },
        },
        {
          id: 'two',
          type: 'text',
          content: ['two'],
          style: {
            padding: [6, 6, 6, 6],
            border: {
              width: 1,
              color: '#0000ff',
              top: { style: 'none' },
              bottom: { style: 'none' },
            },
          },
        },
      ],
    });
    const full = boundsOf(image, RED);
    const sides = boundsOf(image, BLUE);
    if (!full || !sides) throw new Error('a border is missing');
    expect(full.right - full.left).toBeGreaterThan(150);
    expect(full.bottom - full.top).toBeGreaterThan(10);
    expect(sides.right - sides.left).toBeGreaterThan(150);
    expect(sides.bottom - sides.top).toBeGreaterThan(8);
    const horizontalRuns = countRuns(image, BLUE, Math.round(((sides.top + 0.4) / 25.4) * DPI));
    expect(horizontalRuns).toBe(2);
  }, 60_000);
});

function countRuns(image: Raster, wanted: readonly [number, number, number], row: number): number {
  let runs = 0;
  let inside = false;
  for (let x = 0; x < image.width; x += 1) {
    const at = (row * image.width + x) * 4;
    const near = [0, 1, 2].every(
      (channel) => Math.abs((image.rgba[at + channel] ?? 255) - (wanted[channel] ?? 0)) < 60,
    );
    if (near && !inside) runs += 1;
    inside = near;
  }
  return runs;
}

describe('divider line styles in the PDF', () => {
  const dividerRuns = async (line: string | undefined): Promise<number> => {
    const image = await raster({
      schemaVersion: '1.1.0',
      config: { page: { size: 'A4', margins: 15 } },
      body: [
        { id: 'd', type: 'divider', thickness: 1, color: '#ff0000', ...(line ? { line } : {}) },
      ],
    });
    const found = boundsOf(image, RED);
    if (!found) throw new Error('no divider');
    return countRuns(image, RED, Math.round(((found.top + found.bottom) / 2 / 25.4) * DPI));
  };

  it('draws a solid divider as one run, and dashed and dotted dividers as many', async () => {
    const solid = await dividerRuns(undefined);
    const explicit = await dividerRuns('solid');
    const dashed = await dividerRuns('dashed');
    const dotted = await dividerRuns('dotted');
    expect(solid).toBe(1);
    expect(explicit).toBe(1);
    expect(dashed).toBeGreaterThan(10);
    expect(dotted).toBeGreaterThan(dashed);
  }, 60_000);
});
