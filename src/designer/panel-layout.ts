export const START_LIMITS = { min: 200, max: 480 } as const;
export const END_LIMITS = { min: 240, max: 560 } as const;
export const MIN_CANVAS = 360;
export const NARROW_QUERY = '(max-width: 900px)';

const SPLITTERS = 12;

export function panelDefaults(viewport: number): { readonly start: number; readonly end: number } {
  if (viewport >= 1440) return { start: 264, end: 340 };
  if (viewport >= 1100) return { start: 240, end: 300 };
  return { start: 220, end: 280 };
}

function clamp(value: number, limits: { readonly min: number; readonly max: number }): number {
  return Math.min(Math.max(Math.round(value), limits.min), limits.max);
}

export function fitPanels(
  viewport: number,
  start: number,
  end: number,
  startOpen: boolean,
  endOpen: boolean,
): { readonly start: number; readonly end: number } {
  let left = clamp(start, START_LIMITS);
  let right = clamp(end, END_LIMITS);
  const used = (startOpen ? left : 0) + (endOpen ? right : 0) + SPLITTERS;
  let over = used - (viewport - MIN_CANVAS);
  if (over > 0 && endOpen) {
    const cut = Math.min(over, right - END_LIMITS.min);
    right -= cut;
    over -= cut;
  }
  if (over > 0 && startOpen) {
    left -= Math.min(over, left - START_LIMITS.min);
  }
  return { start: left, end: right };
}

export function maxFor(
  viewport: number,
  otherWidth: number,
  otherOpen: boolean,
  limits: { readonly min: number; readonly max: number },
): number {
  const room = viewport - MIN_CANVAS - SPLITTERS - (otherOpen ? otherWidth : 0);
  return Math.max(limits.min, Math.min(limits.max, room));
}
