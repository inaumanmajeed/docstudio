import type { SpacingBox } from '../config/types.js';
import type { RegionShow, RegionSlot } from '../template/types.js';
import type { Rdt, RdtNode } from './types.js';

export function matchesRegionShow(
  show: RegionShow,
  pageNumber: number,
  totalPages: number,
): boolean {
  switch (show) {
    case 'all':
      return true;
    case 'first':
      return pageNumber === 1;
    case 'notFirst':
      return pageNumber !== 1;
    case 'last':
      return pageNumber === totalPages;
    case 'notLast':
      return pageNumber !== totalPages;
    case 'odd':
      return pageNumber % 2 === 1;
    case 'even':
      return pageNumber % 2 === 0;
  }
}

export interface ResolvedSlotRegion {
  readonly id: string | undefined;
  readonly height: number | 'auto';
  readonly gap: number;
  readonly children: readonly RdtNode[];
}

export type ResolvedPageRegions = { readonly [slot in RegionSlot]?: ResolvedSlotRegion };

export function resolveRegionsForPage(
  rdt: Rdt,
  pageNumber: number,
  totalPages: number,
): ResolvedPageRegions {
  const resolved: { -readonly [slot in RegionSlot]?: ResolvedSlotRegion } = {};
  if (rdt.header !== undefined) {
    resolved.header = {
      id: undefined,
      height: rdt.header.height,
      gap: 0,
      children: rdt.header.children,
    };
  }
  if (rdt.footer !== undefined) {
    resolved.footer = {
      id: undefined,
      height: rdt.footer.height,
      gap: 0,
      children: rdt.footer.children,
    };
  }
  for (const entry of rdt.regions ?? []) {
    if (!matchesRegionShow(entry.show, pageNumber, totalPages)) continue;
    resolved[entry.slot] = {
      id: entry.id,
      height: entry.height,
      gap: entry.gap,
      children: entry.children,
    };
  }
  return resolved;
}

export type PageKind = 'first' | 'odd' | 'even';

export const PAGE_KINDS: readonly PageKind[] = ['first', 'odd', 'even'];

function couldApplyToKind(show: RegionShow, kind: PageKind): boolean {
  switch (show) {
    case 'all':
      return true;
    case 'first':
      return kind === 'first';
    case 'notFirst':
      return kind !== 'first';
    case 'last':
      return true;
    case 'notLast':
      return true;
    case 'odd':
      return kind === 'first' || kind === 'odd';
    case 'even':
      return kind === 'even';
  }
}

function boundedWithin(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(value, min), max) : min;
}

interface ReservationWinner {
  readonly height: number;
  readonly gap: number;
}

function reservationForSlot(
  rdt: Rdt,
  slot: RegionSlot,
  kind: PageKind,
  measured: ReadonlyMap<string, number>,
): ReservationWinner {
  let winner: ReservationWinner = { height: 0, gap: 0 };
  const consider = (show: RegionShow, height: number, gap: number): void => {
    if (!couldApplyToKind(show, kind)) return;
    const bounded = boundedWithin(height, 0, 500);
    if (bounded > winner.height) winner = { height: bounded, gap: boundedWithin(gap, 0, 1000) };
  };
  if (slot === 'header' && rdt.header !== undefined) consider('all', rdt.header.height, 0);
  if (slot === 'footer' && rdt.footer !== undefined) consider('all', rdt.footer.height, 0);
  for (const entry of rdt.regions ?? []) {
    if (entry.slot !== slot) continue;
    const height = entry.height === 'auto' ? (measured.get(entry.id) ?? 0) : entry.height;
    consider(entry.show, height, entry.gap);
  }
  return winner;
}

export interface KindMargins {
  readonly top: number;
  readonly bottom: number;
}

export function marginsForKind(
  rdt: Rdt,
  kind: PageKind,
  measured: ReadonlyMap<string, number>,
): KindMargins {
  const header = reservationForSlot(rdt, 'header', kind, measured);
  const subheader = reservationForSlot(rdt, 'subheader', kind, measured);
  const footer = reservationForSlot(rdt, 'footer', kind, measured);
  const top =
    (header.height > 0 ? header.height + header.gap : 0) +
    (subheader.height > 0 ? subheader.height + subheader.gap : 0);
  const bottom = footer.height > 0 ? footer.height + footer.gap : 0;
  return { top, bottom };
}

export function marginsByKind(
  rdt: Rdt,
  measured: ReadonlyMap<string, number>,
): Readonly<Record<PageKind, KindMargins>> {
  return {
    first: marginsForKind(rdt, 'first', measured),
    odd: marginsForKind(rdt, 'odd', measured),
    even: marginsForKind(rdt, 'even', measured),
  };
}

export interface MinimalPage {
  readonly height: number;
  readonly margins: SpacingBox;
}

export function tooTallKinds(
  page: MinimalPage,
  margins: Readonly<Record<PageKind, KindMargins>>,
): readonly PageKind[] {
  const [top, , bottom] = page.margins;
  return PAGE_KINDS.filter((kind) => {
    const kindMargins = margins[kind];
    return page.height - top - bottom - kindMargins.top - kindMargins.bottom < 20;
  });
}
