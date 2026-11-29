export interface FrameValue {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly rotate?: number;
}

export type Handle = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

export const HANDLES: readonly Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export const FRAME_PRECISION = 0.1;
export const SNAP_TOLERANCE_MM = 1.5;
export const MIN_FRAME_MM = 1;
export const SNAP_TOLERANCE_PX = 6;
const ALIGN_EPSILON_MM = 0.05;

export function snapToleranceMm(pxPerMm: number, zoom: number): number {
  const screenPxPerMm = pxPerMm * zoom;
  return screenPxPerMm > 0 ? SNAP_TOLERANCE_PX / screenPxPerMm : SNAP_TOLERANCE_MM;
}

export interface Guide {
  readonly axis: 'x' | 'y';
  readonly at: number;
}

export interface SnapResult {
  readonly frame: FrameValue;
  readonly guides: readonly Guide[];
}

export function roundMm(value: number): number {
  const rounded = Number((Math.round(value / FRAME_PRECISION) * FRAME_PRECISION).toFixed(1));
  return rounded === 0 ? 0 : rounded;
}

export interface SnapTargets {
  readonly xs: readonly number[];
  readonly ys: readonly number[];
}

export function snapTargetsFor(
  container: { readonly w: number; readonly h: number },
  others: readonly FrameValue[],
): SnapTargets {
  const xs = [0, container.w / 2, container.w];
  const ys = [0, container.h / 2, container.h];
  for (const other of others) {
    xs.push(other.x, other.x + other.w / 2, other.x + other.w);
    ys.push(other.y, other.y + other.h / 2, other.y + other.h);
  }
  return { xs, ys };
}

function nearest(
  candidates: readonly number[],
  values: readonly number[],
  tolerance: number,
): { delta: number; at: number } | undefined {
  let best: { delta: number; at: number } | undefined;
  for (const value of values) {
    for (const candidate of candidates) {
      const delta = candidate - value;
      if (
        Math.abs(delta) <= tolerance &&
        (best === undefined || Math.abs(delta) < Math.abs(best.delta))
      ) {
        best = { delta, at: candidate };
      }
    }
  }
  return best;
}

function alignedAt(
  targets: readonly number[],
  features: readonly number[],
  axis: 'x' | 'y',
): Guide[] {
  const seen = new Set<number>();
  const guides: Guide[] = [];
  for (const target of targets) {
    if (seen.has(target)) continue;
    if (features.some((value) => Math.abs(value - target) <= ALIGN_EPSILON_MM)) {
      seen.add(target);
      guides.push({ axis, at: target });
    }
  }
  return guides;
}

export function snapMove(
  frame: FrameValue,
  targets: SnapTargets,
  tolerance: number = SNAP_TOLERANCE_MM,
): SnapResult {
  const sx = nearest(targets.xs, [frame.x, frame.x + frame.w / 2, frame.x + frame.w], tolerance);
  const sy = nearest(targets.ys, [frame.y, frame.y + frame.h / 2, frame.y + frame.h], tolerance);
  const x = roundMm(frame.x + (sx?.delta ?? 0));
  const y = roundMm(frame.y + (sy?.delta ?? 0));
  const guides: Guide[] = [
    ...(sx === undefined ? [] : alignedAt(targets.xs, [x, x + frame.w / 2, x + frame.w], 'x')),
    ...(sy === undefined ? [] : alignedAt(targets.ys, [y, y + frame.h / 2, y + frame.h], 'y')),
  ];
  return { frame: { ...frame, x, y }, guides };
}

export function moveFrame(
  start: FrameValue,
  dx: number,
  dy: number,
  targets: SnapTargets | undefined,
  snap: boolean,
  tolerance: number = SNAP_TOLERANCE_MM,
): SnapResult {
  const moved = { ...start, x: start.x + dx, y: start.y + dy };
  if (!snap || targets === undefined) {
    return { frame: { ...moved, x: roundMm(moved.x), y: roundMm(moved.y) }, guides: [] };
  }
  return snapMove(moved, targets, tolerance);
}

export function resizeFrame(
  start: FrameValue,
  handle: Handle,
  dx: number,
  dy: number,
  targets: SnapTargets | undefined,
  snap: boolean,
  tolerance: number = SNAP_TOLERANCE_MM,
): SnapResult {
  let left = start.x;
  let top = start.y;
  let right = start.x + start.w;
  let bottom = start.y + start.h;
  if (handle.includes('w')) left += dx;
  if (handle.includes('e')) right += dx;
  if (handle.includes('n')) top += dy;
  if (handle.includes('s')) bottom += dy;
  const guides: Guide[] = [];
  if (snap && targets !== undefined) {
    if (handle.includes('w')) {
      const hit = nearest(targets.xs, [left], tolerance);
      if (hit !== undefined) {
        left += hit.delta;
        guides.push({ axis: 'x', at: hit.at });
      }
    }
    if (handle.includes('e')) {
      const hit = nearest(targets.xs, [right], tolerance);
      if (hit !== undefined) {
        right += hit.delta;
        guides.push({ axis: 'x', at: hit.at });
      }
    }
    if (handle.includes('n')) {
      const hit = nearest(targets.ys, [top], tolerance);
      if (hit !== undefined) {
        top += hit.delta;
        guides.push({ axis: 'y', at: hit.at });
      }
    }
    if (handle.includes('s')) {
      const hit = nearest(targets.ys, [bottom], tolerance);
      if (hit !== undefined) {
        bottom += hit.delta;
        guides.push({ axis: 'y', at: hit.at });
      }
    }
  }
  if (right - left < MIN_FRAME_MM) {
    if (handle.includes('w')) left = right - MIN_FRAME_MM;
    else right = left + MIN_FRAME_MM;
  }
  if (bottom - top < MIN_FRAME_MM) {
    if (handle.includes('n')) top = bottom - MIN_FRAME_MM;
    else bottom = top + MIN_FRAME_MM;
  }
  const frame: FrameValue = {
    ...start,
    x: roundMm(left),
    y: roundMm(top),
    w: roundMm(right - left),
    h: roundMm(bottom - top),
  };
  return { frame, guides };
}

export function rotateFrame(
  start: FrameValue,
  pointer: { readonly x: number; readonly y: number },
  stepDegrees: number,
): FrameValue {
  const cx = start.x + start.w / 2;
  const cy = start.y + start.h / 2;
  const angle = (Math.atan2(pointer.y - cy, pointer.x - cx) * 180) / Math.PI + 90;
  let degrees = Math.round(angle / stepDegrees) * stepDegrees;
  while (degrees > 180) degrees -= 360;
  while (degrees < -180) degrees += 360;
  return { ...start, rotate: degrees === 0 ? 0 : degrees };
}

export function nudgeFrame(start: FrameValue, key: string, big: boolean): FrameValue | undefined {
  const step = big ? 5 : 0.5;
  switch (key) {
    case 'ArrowLeft':
      return { ...start, x: roundMm(start.x - step) };
    case 'ArrowRight':
      return { ...start, x: roundMm(start.x + step) };
    case 'ArrowUp':
      return { ...start, y: roundMm(start.y - step) };
    case 'ArrowDown':
      return { ...start, y: roundMm(start.y + step) };
    default:
      return undefined;
  }
}

export function clampFrame(
  frame: FrameValue,
  container: { readonly w: number; readonly h: number },
  overshootMm: number,
): FrameValue {
  const minX = -overshootMm;
  const minY = -overshootMm;
  const maxX = container.w + overshootMm - frame.w;
  const maxY = container.h + overshootMm - frame.h;
  return {
    ...frame,
    x: roundMm(Math.min(Math.max(frame.x, minX), Math.max(minX, maxX))),
    y: roundMm(Math.min(Math.max(frame.y, minY), Math.max(minY, maxY))),
  };
}
