import type { EffectivePage } from './types.js';

export interface PageDimensions {
  readonly width: number;
  readonly height: number;
}

const SIZES: Readonly<Record<string, readonly [number, number]>> = {
  A3: [297, 420],
  A4: [210, 297],
  A5: [148, 210],
  A6: [105, 148],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
};

export function resolvePageDimensions(
  page: Pick<EffectivePage, 'size' | 'orientation'>,
): PageDimensions {
  const named = typeof page.size === 'string' ? SIZES[page.size] : undefined;
  const portrait: readonly [number, number] =
    typeof page.size === 'string' ? (named ?? [210, 297]) : [page.size.w, page.size.h];
  const [shortSide, longSide] = [
    Math.min(portrait[0], portrait[1]),
    Math.max(portrait[0], portrait[1]),
  ];
  if (typeof page.size !== 'string') {
    return page.orientation === 'landscape'
      ? { width: Math.max(page.size.w, page.size.h), height: Math.min(page.size.w, page.size.h) }
      : { width: page.size.w, height: page.size.h };
  }
  return page.orientation === 'landscape'
    ? { width: longSide, height: shortSide }
    : { width: shortSide, height: longSide };
}
