import { fontFaceCss } from '../lib/fonts.js';

export type Rgb = readonly [number, number, number];

export interface Rect {
  readonly name: string;
  readonly color: Rgb;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export const RECTS: readonly Rect[] = [
  { name: 'R1', color: [255, 0, 0], x: 20, y: 30, w: 100, h: 40 },
  { name: 'R2', color: [0, 200, 0], x: 150, y: 30, w: 80, h: 25.5 },
  { name: 'R3', color: [0, 0, 255], x: 20, y: 100, w: 60.25, h: 33.75 },
];

export const Z_LOW: { color: Rgb; x: number; y: number; w: number; h: number } = {
  color: [255, 0, 255],
  x: 200,
  y: 100,
  w: 40,
  h: 40,
};
export const Z_HIGH: { color: Rgb; x: number; y: number; w: number; h: number } = {
  color: [0, 255, 255],
  x: 220,
  y: 120,
  w: 40,
  h: 40,
};

export const ROTATED: { color: Rgb; x: number; y: number; w: number; h: number; degrees: number } =
  {
    color: [255, 165, 0],
    x: 100,
    y: 150,
    w: 60,
    h: 20,
    degrees: 30,
  };

export const TEXT = { x: 20, y: 170, sizePt: 14, label: 'FIXED-TEXT' };

export const MIRROR: Record<
  'mirrored' | 'physical',
  { color: Rgb; x: number; y: number; w: number; h: number }
> = {
  mirrored: { color: [128, 0, 128], x: 10, y: 20, w: 50, h: 20 },
  physical: { color: [0, 128, 128], x: 10, y: 60, w: 50, h: 20 },
};

const rgb = (c: Rgb): string => `rgb(${String(c[0])},${String(c[1])},${String(c[2])})`;

export function buildDocument(): string {
  const rects = RECTS.map(
    (r) =>
      `<div style="position:absolute;left:${String(r.x)}mm;top:${String(r.y)}mm;width:${String(r.w)}mm;height:${String(r.h)}mm;background:${rgb(r.color)}"></div>`,
  ).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fontFaceCss(['DS Sans'])}
@page { size: A4 landscape; margin: 0; }
html, body { margin: 0; padding: 0; }
.fixed { position: relative; width: 297mm; height: 210mm; overflow: hidden; break-after: page; font-family: 'DS Sans', sans-serif; }
.fixed > * { position: absolute; }
</style></head><body>
<div class="fixed" id="p1">
${rects}
<div style="left:${String(Z_HIGH.x)}mm;top:${String(Z_HIGH.y)}mm;width:${String(Z_HIGH.w)}mm;height:${String(Z_HIGH.h)}mm;background:${rgb(Z_HIGH.color)};z-index:2"></div>
<div style="left:${String(Z_LOW.x)}mm;top:${String(Z_LOW.y)}mm;width:${String(Z_LOW.w)}mm;height:${String(Z_LOW.h)}mm;background:${rgb(Z_LOW.color)};z-index:1"></div>
<div style="left:${String(ROTATED.x)}mm;top:${String(ROTATED.y)}mm;width:${String(ROTATED.w)}mm;height:${String(ROTATED.h)}mm;background:${rgb(ROTATED.color)};transform:rotate(${String(ROTATED.degrees)}deg);transform-origin:50% 50%"></div>
<div style="left:${String(TEXT.x)}mm;top:${String(TEXT.y)}mm;font-size:${String(TEXT.sizePt)}pt;line-height:1;white-space:nowrap">${TEXT.label}</div>
</div>
<div class="fixed" id="p2" dir="rtl">
<div style="right:${String(MIRROR.mirrored.x)}mm;top:${String(MIRROR.mirrored.y)}mm;width:${String(MIRROR.mirrored.w)}mm;height:${String(MIRROR.mirrored.h)}mm;background:${rgb(MIRROR.mirrored.color)}"></div>
<div style="left:${String(MIRROR.physical.x)}mm;top:${String(MIRROR.physical.y)}mm;width:${String(MIRROR.physical.w)}mm;height:${String(MIRROR.physical.h)}mm;background:${rgb(MIRROR.physical.color)}"></div>
</div>
</body></html>`;
}
