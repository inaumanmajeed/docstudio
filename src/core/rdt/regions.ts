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
