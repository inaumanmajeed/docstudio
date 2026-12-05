const COLOR = /^(#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|[A-Za-z]{3,20})$/;
const FONT_FAMILY = /^[A-Za-z0-9 _,-]{1,128}$/;
const PERCENT_OR_AUTO = /^(auto|[0-9]+(\.[0-9]+)?%)$/;
const TRACK = /^(auto|[0-9]+(\.[0-9]+)?(%|fr))$/;
const GENERIC_FAMILIES: ReadonlySet<string> = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
]);

export type Record2 = Readonly<Record<string, unknown>>;

export function isRecord(value: unknown): value is Record2 {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function formatNumber(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

export function finiteWithin(value: unknown, min: number, max: number): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
    ? value
    : undefined;
}

export function length(
  value: unknown,
  unit: 'mm' | 'pt',
  min: number,
  max: number,
): string | undefined {
  const checked = finiteWithin(value, min, max);
  return checked === undefined ? undefined : `${formatNumber(checked)}${unit}`;
}

export function color(value: unknown): string | undefined {
  return typeof value === 'string' && COLOR.test(value) ? value : undefined;
}

export function fontFamilies(value: unknown): string | undefined {
  if (typeof value !== 'string' || !FONT_FAMILY.test(value)) return undefined;
  const names = value
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
  if (names.length === 0) return undefined;
  return names.map((name) => (GENERIC_FAMILIES.has(name) ? name : `"${name}"`)).join(',');
}

export function sizeValue(value: unknown): string | undefined {
  if (typeof value === 'number') return length(value, 'mm', 0, 10000);
  return typeof value === 'string' && PERCENT_OR_AUTO.test(value) ? value : undefined;
}

export function trackValue(value: unknown): string | undefined {
  if (typeof value === 'number') return length(value, 'mm', 0, 10000);
  return typeof value === 'string' && TRACK.test(value) ? value : undefined;
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return allowed.find((candidate) => candidate === value);
}

export function familyNames(value: unknown): readonly string[] {
  if (typeof value !== 'string' || !FONT_FAMILY.test(value)) return [];
  return value
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name.length > 0 && !GENERIC_FAMILIES.has(name));
}
