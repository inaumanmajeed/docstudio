import type { RdtNode, RegionShow, RegionSlot } from '../core/index.js';
import type { PageBox } from './page.js';

export type PageKind = 'first' | 'odd' | 'even';

export const PAGE_KINDS: readonly PageKind[] = ['first', 'odd', 'even'];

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

export function needsRegionOverlay(rdt: MinimalRdt): boolean {
  return (rdt.regions ?? []).some((entry) => entry.show !== 'all' || entry.height === 'auto');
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

function couldApply(show: RegionShow, kind: PageKind): boolean {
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

export function allShowWinners(rdt: MinimalRdt): { -readonly [slot in RegionSlot]?: SlotWinner } {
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
    winners[entry.slot] = {
      id: entry.id,
      height: entry.height === 'auto' ? 0 : boundedHeight(entry.height),
      gap: boundedGap(entry.gap),
      children: entry.children,
    };
  }
  return winners;
}

function heightOf(source: FurnitureSource, measured: ReadonlyMap<string, number>): number {
  const raw =
    source.height === 'auto'
      ? ((source.id === undefined ? undefined : measured.get(source.id)) ?? 0)
      : source.height;
  return bounded(raw, 0, 500);
}

function reservationForSlot(
  sources: readonly FurnitureSource[],
  slot: RegionSlot,
  kind: PageKind,
  measured: ReadonlyMap<string, number>,
): { readonly height: number; readonly gap: number } {
  let winner = { height: 0, gap: 0 };
  for (const source of sources) {
    if (source.slot !== slot || !couldApply(source.show, kind)) continue;
    const height = heightOf(source, measured);
    if (height > winner.height) winner = { height, gap: bounded(source.gap, 0, 1000) };
  }
  return winner;
}

export interface KindMargins {
  readonly top: number;
  readonly bottom: number;
}

export function marginsForKind(
  sources: readonly FurnitureSource[],
  kind: PageKind,
  measured: ReadonlyMap<string, number>,
): KindMargins {
  const header = reservationForSlot(sources, 'header', kind, measured);
  const subheader = reservationForSlot(sources, 'subheader', kind, measured);
  const footer = reservationForSlot(sources, 'footer', kind, measured);
  const top =
    (header.height > 0 ? header.height + header.gap : 0) +
    (subheader.height > 0 ? subheader.height + subheader.gap : 0);
  const bottom = footer.height > 0 ? footer.height + footer.gap : 0;
  return { top, bottom };
}

export function marginsByKind(
  sources: readonly FurnitureSource[],
  measured: ReadonlyMap<string, number>,
): Readonly<Record<PageKind, KindMargins>> {
  return {
    first: marginsForKind(sources, 'first', measured),
    odd: marginsForKind(sources, 'odd', measured),
    even: marginsForKind(sources, 'even', measured),
  };
}

export function tooTallKinds(
  box: PageBox,
  margins: Readonly<Record<PageKind, KindMargins>>,
): readonly PageKind[] {
  const [top, , bottom] = box.margins;
  return PAGE_KINDS.filter((kind) => {
    const kindMargins = margins[kind];
    const body = box.height - top - bottom - kindMargins.top - kindMargins.bottom;
    return body < 20;
  });
}

export function oddEvenSelectors(direction: 'ltr' | 'rtl'): {
  readonly odd: ':right' | ':left';
  readonly even: ':right' | ':left';
} {
  return direction === 'rtl' ? { odd: ':left', even: ':right' } : { odd: ':right', even: ':left' };
}
