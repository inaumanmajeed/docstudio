import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadPdf, rasterize, type Raster } from '../../validation/lib/pdf-inspect.js';
import type { PdfService } from '../../src/server/index.js';
import { compileTree, createTestService } from './support.js';

const DPI = 150;
const mm = (pixels: number): number => (pixels / DPI) * 25.4;
const px = (millimetres: number): number => Math.round((millimetres / 25.4) * DPI);

let service: PdfService;
beforeAll(() => {
  service = createTestService({ concurrency: 2 });
});
afterAll(async () => {
  await service.close();
});

type Color = readonly [number, number, number];
const GREEN: Color = [0, 170, 0];
const RED: Color = [255, 0, 0];
const BLUE: Color = [0, 0, 255];
const MAGENTA: Color = [255, 0, 255];
const ORANGE: Color = [255, 136, 0];

async function raster(template: unknown): Promise<Raster> {
  const tree = compileTree({ template, data: {} });
  const result = await service.render({ rdt: tree, options: {} });
  if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
  return rasterize(await loadPdf(Buffer.from(result.pdf)), 1, DPI);
}

const near = (image: Raster, x: number, y: number, wanted: Color): boolean => {
  const at = (y * image.width + x) * 4;
  return [0, 1, 2].every(
    (channel) => Math.abs((image.rgba[at + channel] ?? 255) - (wanted[channel] ?? 0)) < 40,
  );
};

function runsAlongRow(image: Raster, y: number, wanted: Color): number[] {
  const found: number[] = [];
  let inside = false;
  for (let x = 0; x < image.width; x += 1) {
    const hit = near(image, x, y, wanted);
    if (hit && !inside) found.push(mm(x));
    inside = hit;
  }
  return found;
}

function runsAlongColumn(image: Raster, x: number, wanted: Color): number[] {
  const found: number[] = [];
  let inside = false;
  for (let y = 0; y < image.height; y += 1) {
    const hit = near(image, x, y, wanted);
    if (hit && !inside) found.push(mm(y));
    inside = hit;
  }
  return found;
}

const WIDTHS = [30, 50, 100];

function template(
  direction: 'ltr' | 'rtl',
  rules: unknown,
  extra: Record<string, unknown> = {},
  rowStyle?: unknown,
): unknown {
  return {
    schemaVersion: '1.1.0',
    config: { page: { size: 'A4', margins: 15, direction } },
    body: [
      {
        id: 'tb',
        type: 'table',
        columns: WIDTHS.map((w, i) => ({
          id: `c${String(i)}`,
          header: `H${String(i)}`,
          width: { mode: 'fixed', value: w },
        })),
        rows: [0, 1, 2].map((r) => ({
          cells: WIDTHS.map((_w, c) => ({ text: `r${String(r)}c${String(c)}` })),
          ...(r === 1 && rowStyle !== undefined ? { style: rowStyle } : {}),
        })),
        ...(rules === undefined ? {} : { rules }),
        ...extra,
      },
    ],
  };
}

const COLUMN_RULE = { width: 0.6, color: '#ff0000' };
const ROW_RULE = { width: 0.6, color: '#00aa00' };
const OUTER_RULE = { width: 0.6, color: '#0000ff' };

describe('table rules in the PDF', () => {
  it('draws row lines between rows, column lines between columns and a frame around the table', async () => {
    const image = await raster(
      template('ltr', { rows: ROW_RULE, columns: COLUMN_RULE, outer: OUTER_RULE }),
    );
    const framed = runsAlongColumn(image, px(16), BLUE);
    expect(framed).toHaveLength(2);
    const [top = 0, bottom = 0] = framed;
    expect(bottom - top).toBeGreaterThan(15);
    const between = runsAlongColumn(image, px(16), GREEN);
    expect(between).toHaveLength(3);
    const midBody = px((top + bottom) / 2 + 1);
    const verticals = runsAlongRow(image, midBody, RED);
    expect(verticals).toHaveLength(2);
    expect(Math.abs((verticals[0] ?? 0) - 45)).toBeLessThan(1);
    expect(Math.abs((verticals[1] ?? 0) - 95)).toBeLessThan(1);
    const edges = runsAlongRow(image, midBody, BLUE);
    expect(edges).toHaveLength(2);
    expect(Math.abs((edges[0] ?? 0) - 15)).toBeLessThan(1);
    expect(Math.abs((edges[1] ?? 0) - 195)).toBeLessThan(1);
  }, 60_000);

  it('mirrors the column order and the column lines in a right to left table', async () => {
    const image = await raster(
      template('rtl', { rows: ROW_RULE, columns: COLUMN_RULE, outer: OUTER_RULE }),
    );
    const framed = runsAlongColumn(image, px(16), BLUE);
    expect(framed).toHaveLength(2);
    const [top = 0, bottom = 0] = framed;
    const verticals = runsAlongRow(image, px((top + bottom) / 2 + 1), RED);
    expect(verticals).toHaveLength(2);
    expect(Math.abs((verticals[0] ?? 0) - 115)).toBeLessThan(1);
    expect(Math.abs((verticals[1] ?? 0) - 165)).toBeLessThan(1);
  }, 60_000);

  it('draws no line at all when the rules are empty and the built-in lines when there are no rules', async () => {
    const none = await raster(template('ltr', {}));
    const builtIn = await raster(template('ltr', undefined));
    const grey: Color = [204, 204, 204];
    expect(runsAlongColumn(none, px(16), grey)).toHaveLength(0);
    expect(runsAlongColumn(none, px(16), [102, 102, 102])).toHaveLength(0);
    expect(runsAlongColumn(builtIn, px(16), grey).length).toBeGreaterThan(0);
  }, 60_000);

  it('lets a row style replace the rule between its rows', async () => {
    const image = await raster(
      template(
        'ltr',
        { rows: ROW_RULE, outer: OUTER_RULE },
        {},
        { border: { bottom: { width: 1.2, color: '#ff8800' } } },
      ),
    );
    expect(runsAlongColumn(image, px(16), ORANGE)).toHaveLength(1);
    expect(runsAlongColumn(image, px(16), GREEN)).toHaveLength(2);
  }, 60_000);

  it('draws the footer line above the footer and closes the frame under it', async () => {
    const image = await raster(
      template(
        'ltr',
        { rows: ROW_RULE, outer: OUTER_RULE, footer: { width: 0.6, color: '#ff00ff' } },
        { footer: [{ cells: [{ text: 'Total', span: 3 }] }] },
      ),
    );
    const above = runsAlongColumn(image, px(16), MAGENTA);
    expect(above).toHaveLength(1);
    const framed = runsAlongColumn(image, px(16), BLUE);
    expect(framed).toHaveLength(2);
    expect((framed[1] ?? 0) - (above[0] ?? 0)).toBeGreaterThan(3);
  }, 60_000);
});
