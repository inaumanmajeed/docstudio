export const PX_PER_MM = 96 / 25.4;

export interface ViewportMetrics {
  readonly originX: number;
  readonly originY: number;
  readonly scrollLeft: number;
  readonly scrollTop: number;
  readonly zoom: number;
  readonly width: number;
  readonly height: number;
}

export const EMPTY_METRICS: ViewportMetrics = {
  originX: 0,
  originY: 0,
  scrollLeft: 0,
  scrollTop: 0,
  zoom: 1,
  width: 0,
  height: 0,
};

export function mmToView(mm: number, origin: number, scroll: number, zoom: number): number {
  return origin - scroll + mm * PX_PER_MM * zoom;
}

export function viewToMm(px: number, origin: number, scroll: number, zoom: number): number {
  return (px - origin + scroll) / (PX_PER_MM * zoom);
}

export function sameMetrics(a: ViewportMetrics, b: ViewportMetrics): boolean {
  return (
    a.originX === b.originX &&
    a.originY === b.originY &&
    a.scrollLeft === b.scrollLeft &&
    a.scrollTop === b.scrollTop &&
    a.zoom === b.zoom &&
    a.width === b.width &&
    a.height === b.height
  );
}

export function fitZoom(
  viewport: { readonly width: number; readonly height: number },
  page: { readonly width: number; readonly height: number },
  mode: 'width' | 'page',
  margin: number | { readonly x: number; readonly y: number },
): number {
  const marginX = typeof margin === 'number' ? margin : margin.x;
  const marginY = typeof margin === 'number' ? margin : margin.y;
  if (page.width <= 0 || page.height <= 0) return 1;
  const byWidth = (viewport.width - marginX * 2) / page.width;
  const byHeight = (viewport.height - marginY * 2) / page.height;
  const raw = mode === 'width' ? byWidth : Math.min(byWidth, byHeight);
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  return Math.min(4, Math.max(0.1, Math.floor(raw * 100) / 100));
}

export function scrollForAnchor(mm: number, pointer: number, origin: number, zoom: number): number {
  return Math.max(0, origin + mm * PX_PER_MM * zoom - pointer);
}

export function clampZoom(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(4, Math.max(0.1, Math.round(value * 100) / 100));
}
