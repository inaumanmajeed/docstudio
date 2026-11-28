import { PX_PER_MM, mmToView, viewToMm } from './viewport.js';

export interface RulerTick {
  readonly position: number;
  readonly level: 'major' | 'mid' | 'minor';
  readonly label: string | undefined;
}

export interface RulerSpec {
  readonly origin: number;
  readonly scroll: number;
  readonly zoom: number;
  readonly length: number;
}

const STEPS_MM: readonly number[] = [
  0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000,
];
const MIN_MAJOR_PX = 64;
const MIN_MINOR_PX = 5;
const MAX_TICKS = 2000;

function divisionsFor(step: number): number {
  const mantissa = step / 10 ** Math.floor(Math.log10(step));
  if (mantissa === 2) return 4;
  if (mantissa === 5) return 5;
  return 10;
}

export function majorStepMm(zoom: number): number {
  const pxPerMm = PX_PER_MM * zoom;
  return (
    STEPS_MM.find((step) => step * pxPerMm >= MIN_MAJOR_PX) ?? STEPS_MM[STEPS_MM.length - 1] ?? 1
  );
}

export function formatMm(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function rulerTicks(spec: RulerSpec): RulerTick[] {
  if (spec.length <= 0 || spec.zoom <= 0) return [];
  const pxPerMm = PX_PER_MM * spec.zoom;
  const major = majorStepMm(spec.zoom);
  const divisions = divisionsFor(major);
  const minor = major / divisions;
  const drawMinor = minor * pxPerMm >= MIN_MINOR_PX;
  const step = drawMinor ? minor : major;
  const per = drawMinor ? divisions : 1;
  const startMm = viewToMm(0, spec.origin, spec.scroll, spec.zoom);
  const endMm = viewToMm(spec.length, spec.origin, spec.scroll, spec.zoom);
  const first = Math.floor(startMm / step) - 1;
  const last = Math.ceil(endMm / step) + 1;
  const ticks: RulerTick[] = [];
  for (let index = first; index <= last && ticks.length < MAX_TICKS; index += 1) {
    const mm = Math.round(index * step * 10000) / 10000;
    const position = mmToView(mm, spec.origin, spec.scroll, spec.zoom);
    if (position < -1 || position > spec.length + 1) continue;
    const isMajor = index % per === 0;
    const isMid = !isMajor && per % 2 === 0 && index % (per / 2) === 0;
    ticks.push({
      position,
      level: isMajor ? 'major' : isMid ? 'mid' : 'minor',
      label: isMajor ? formatMm(mm) : undefined,
    });
  }
  return ticks;
}
