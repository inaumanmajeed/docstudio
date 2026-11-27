import type { ContainerRef, NodeIndex } from './model.js';
import { isDescendantOrSelf } from './model.js';

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface GeoItem {
  readonly id: string;
  readonly box: Box;
}

export interface Geometry {
  readonly items: readonly GeoItem[];
  readonly regions: {
    readonly header?: Box;
    readonly body?: Box;
    readonly footer?: Box;
  };
}

export type Dragged =
  { readonly kind: 'new'; readonly type: string } | { readonly kind: 'move'; readonly id: string };

export type DropTarget =
  | {
      readonly ok: true;
      readonly container: ContainerRef;
      readonly index: number;
      readonly indicator: Box;
      readonly fixedAt: Point | undefined;
    }
  | { readonly ok: false; readonly reason: string };

const FLOW_CONTAINERS = new Set(['stack', 'row', 'grid', 'section', 'fixed', 'repeater']);

export function contains(box: Box, point: Point): boolean {
  return (
    point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h
  );
}

function area(box: Box): number {
  return box.w * box.h;
}

function centre(box: Box): Point {
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
}

export function insertionIndex(children: readonly Box[], point: Point): number {
  if (children.length === 0) return 0;
  const first = children[0];
  const last = children[children.length - 1];
  if (first === undefined || last === undefined) return 0;
  const reversed =
    children.length > 1 &&
    centre(first).x > centre(last).x &&
    Math.abs(centre(first).y - centre(last).y) < Math.max(first.h, last.h);
  let count = 0;
  for (const child of children) {
    const c = centre(child);
    const rowAbove = point.y > child.y + child.h;
    const rowBelow = point.y < child.y;
    let precedes: boolean;
    if (rowAbove) precedes = true;
    else if (rowBelow) precedes = false;
    else precedes = reversed ? c.x > point.x : c.x < point.x;
    if (precedes) count += 1;
  }
  return count;
}

function indicatorFor(children: readonly Box[], index: number, container: Box): Box {
  const thickness = 2;
  const before = children[index - 1];
  const after = children[index];
  if (before === undefined && after === undefined) {
    return { x: container.x, y: container.y, w: container.w, h: thickness };
  }
  if (after === undefined && before !== undefined) {
    return { x: before.x, y: before.y + before.h, w: before.w, h: thickness };
  }
  if (after !== undefined) {
    return { x: after.x, y: after.y - thickness, w: after.w, h: thickness };
  }
  return container;
}

export function resolveDrop(
  geometry: Geometry,
  index: NodeIndex,
  point: Point,
  dragged: Dragged,
): DropTarget {
  const boxOf = new Map(geometry.items.map((item) => [item.id, item.box]));
  const excluded = (id: string): boolean =>
    dragged.kind === 'move' && isDescendantOrSelf(index, dragged.id, id);
  let best: { container: ContainerRef; box: Box; depth: number } | undefined;
  for (const item of geometry.items) {
    const entry = index.entries.get(item.id);
    if (entry === undefined || !FLOW_CONTAINERS.has(entry.type) || excluded(item.id)) continue;
    if (!contains(item.box, point)) continue;
    const better =
      best === undefined ||
      entry.depth > best.depth ||
      (entry.depth === best.depth && area(item.box) < area(best.box));
    if (better) {
      best = {
        container: { kind: 'node', id: item.id, list: 'children' },
        box: item.box,
        depth: entry.depth,
      };
    }
  }
  if (best === undefined) {
    const regions: [ContainerRef, Box | undefined][] = [
      [{ kind: 'header' }, geometry.regions.header],
      [{ kind: 'footer' }, geometry.regions.footer],
      [{ kind: 'body' }, geometry.regions.body],
    ];
    for (const [container, box] of regions) {
      if (box !== undefined && contains(box, point)) {
        best = { container, box, depth: -1 };
        break;
      }
    }
  }
  if (best === undefined) return { ok: false, reason: 'drop inside the page' };
  const container = best.container;
  const children: Box[] = [];
  for (const entry of index.entries.values()) {
    const same =
      container.kind === 'node'
        ? entry.container.kind === 'node' &&
          entry.container.id === container.id &&
          entry.container.list === container.list
        : entry.container.kind === container.kind;
    if (!same || (dragged.kind === 'move' && entry.id === dragged.id)) continue;
    const box = boxOf.get(entry.id);
    if (box !== undefined) children.push(box);
  }
  const parentType = container.kind === 'node' ? index.entries.get(container.id)?.type : undefined;
  if (parentType === 'fixed') {
    return {
      ok: true,
      container,
      index: children.length,
      indicator: { x: point.x, y: point.y, w: 2, h: 2 },
      fixedAt: { x: point.x - best.box.x, y: point.y - best.box.y },
    };
  }
  const position = insertionIndex(children, point);
  return {
    ok: true,
    container,
    index: position,
    indicator: indicatorFor(children, position, best.box),
    fixedAt: undefined,
  };
}

export function moveCommandIndex(
  index: NodeIndex,
  id: string,
  container: ContainerRef,
  position: number,
): number {
  const entry = index.entries.get(id);
  if (entry === undefined) return position;
  const sameContainer =
    container.kind === 'node'
      ? entry.container.kind === 'node' &&
        entry.container.id === container.id &&
        entry.container.list === container.list
      : entry.container.kind === container.kind;
  return sameContainer && position >= entry.index ? position + 1 : position;
}
