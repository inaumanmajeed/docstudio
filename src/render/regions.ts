import type { KindMargins, RdtNode, RegionShow, RegionSlot } from '../core/index.js';

export interface FurnitureSource {
  readonly id: string | undefined;
  readonly slot: RegionSlot;
  readonly show: RegionShow;
  readonly height: number | 'auto';
  readonly gap: number;
  readonly children: readonly RdtNode[];
}

interface MinimalRdt {
  readonly header?: { readonly height: number; readonly children: readonly RdtNode[] };
  readonly footer?: { readonly height: number; readonly children: readonly RdtNode[] };
  readonly regions?: readonly {
    readonly id: string;
    readonly slot: RegionSlot;
    readonly show: RegionShow;
    readonly height: number | 'auto';
    readonly gap: number;
    readonly children: readonly RdtNode[];
  }[];
}

function hasNonDecimalPageNumber(nodes: readonly RdtNode[]): boolean {
  for (const node of nodes) {
    if (
      node.kind === 'pageNumber' &&
      node.counterStyle !== undefined &&
      node.counterStyle !== 'decimal'
    ) {
      return true;
    }
    if ('children' in node && hasNonDecimalPageNumber(node.children)) return true;
  }
  return false;
}

export function needsRegionOverlay(rdt: MinimalRdt): boolean {
  if ((rdt.regions ?? []).some((entry) => entry.show !== 'all' || entry.height === 'auto')) {
    return true;
  }
  return (
    hasNonDecimalPageNumber(rdt.header?.children ?? []) ||
    hasNonDecimalPageNumber(rdt.footer?.children ?? []) ||
    (rdt.regions ?? []).some((entry) => hasNonDecimalPageNumber(entry.children))
  );
}

export function furnitureSources(rdt: MinimalRdt): readonly FurnitureSource[] {
  const sources: FurnitureSource[] = [];
  if (rdt.header !== undefined) {
    sources.push({
      id: undefined,
      slot: 'header',
      show: 'all',
      height: rdt.header.height,
      gap: 0,
      children: rdt.header.children,
    });
  }
  if (rdt.footer !== undefined) {
    sources.push({
      id: undefined,
      slot: 'footer',
      show: 'all',
      height: rdt.footer.height,
      gap: 0,
      children: rdt.footer.children,
    });
  }
  for (const entry of rdt.regions ?? []) {
    sources.push({
      id: entry.id,
      slot: entry.slot,
      show: entry.show,
      height: entry.height,
      gap: entry.gap,
      children: entry.children,
    });
  }
  return sources;
}

function bounded(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(value, min), max) : min;
}

export function boundedHeight(value: number): number {
  return bounded(value, 0, 500);
}

export function boundedGap(value: number): number {
  return bounded(value, 0, 1000);
}

export interface SlotWinner {
  readonly id: string | undefined;
  readonly height: number;
  readonly gap: number;
  readonly children: readonly RdtNode[];
}

export function allShowWinners(
  rdt: MinimalRdt,
  measured: ReadonlyMap<string, number> = new Map(),
): { -readonly [slot in RegionSlot]?: SlotWinner } {
  const winners: { -readonly [slot in RegionSlot]?: SlotWinner } = {};
  if (rdt.header !== undefined) {
    winners.header = {
      id: undefined,
      height: boundedHeight(rdt.header.height),
      gap: 0,
      children: rdt.header.children,
    };
  }
  if (rdt.footer !== undefined) {
    winners.footer = {
      id: undefined,
      height: boundedHeight(rdt.footer.height),
      gap: 0,
      children: rdt.footer.children,
    };
  }
  for (const entry of rdt.regions ?? []) {
    if (entry.show !== 'all') continue;
    const height = entry.height === 'auto' ? (measured.get(entry.id) ?? 0) : entry.height;
    winners[entry.slot] = {
      id: entry.id,
      height: boundedHeight(height),
      gap: boundedGap(entry.gap),
      children: entry.children,
    };
  }
  return winners;
}

export function fallbackMargins(
  winners: Readonly<{ -readonly [slot in RegionSlot]?: SlotWinner }>,
): KindMargins {
  const header = winners.header;
  const subheader = winners.subheader;
  const footer = winners.footer;
  const top =
    (header !== undefined && header.height > 0 ? header.height + header.gap : 0) +
    (subheader !== undefined && subheader.height > 0 ? subheader.height + subheader.gap : 0);
  const bottom = footer !== undefined && footer.height > 0 ? footer.height + footer.gap : 0;
  return { top, bottom };
}

export function oddEvenSelectors(direction: 'ltr' | 'rtl'): {
  readonly odd: ':right' | ':left';
  readonly even: ':right' | ':left';
} {
  return direction === 'rtl' ? { odd: ':left', even: ':right' } : { odd: ':right', even: ':left' };
}
