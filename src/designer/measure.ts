import type { Box, Geometry, GeoItem } from './geometry.js';
import { mapRdtId, type NodeIndex } from './model.js';

export interface Measured {
  readonly geometry: Geometry;
  readonly all: ReadonlyMap<string, readonly Box[]>;
  readonly size: { readonly w: number; readonly h: number };
}

function boxOf(element: Element): Box {
  const rect = element.getBoundingClientRect();
  return { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
}

function regionBox(doc: Document, selector: string): Box | undefined {
  const element = doc.querySelector(selector);
  return element === null ? undefined : boxOf(element);
}

export function scrollSize(doc: Document): { readonly w: number; readonly h: number } | undefined {
  const root: unknown = Reflect.get(doc, 'documentElement');
  if (typeof root !== 'object' || root === null) return undefined;
  const w: unknown = Reflect.get(root, 'scrollWidth');
  const h: unknown = Reflect.get(root, 'scrollHeight');
  return { w: typeof w === 'number' ? w : 0, h: typeof h === 'number' ? h : 0 };
}

export function measureDocument(doc: Document, index: NodeIndex): Measured {
  const items: GeoItem[] = [];
  const all = new Map<string, Box[]>();
  for (const element of doc.querySelectorAll('[data-ds-id]')) {
    const raw = element.getAttribute('data-ds-id');
    if (raw === null) continue;
    const id = mapRdtId(raw, index);
    if (id === undefined) continue;
    const box = boxOf(element);
    const list = all.get(id);
    if (list === undefined) {
      all.set(id, [box]);
      items.push({ id, box });
    } else {
      list.push(box);
    }
  }
  const header = regionBox(doc, '.ds-header');
  const body = regionBox(doc, '.ds-content');
  const footer = regionBox(doc, '.ds-footer');
  return {
    geometry: {
      items,
      regions: {
        ...(header === undefined ? {} : { header }),
        ...(body === undefined ? {} : { body }),
        ...(footer === undefined ? {} : { footer }),
      },
    },
    all,
    size: scrollSize(doc) ?? { w: 0, h: 0 },
  };
}

function isElement(target: EventTarget | null): target is Element {
  return target !== null && 'nodeType' in target && target.nodeType === 1;
}

export function elementIdAt(target: EventTarget | null, index: NodeIndex): string | undefined {
  if (!isElement(target)) return undefined;
  let current: Element | null = target;
  while (current !== null) {
    const raw = current.getAttribute('data-ds-id');
    if (raw !== null) return mapRdtId(raw, index);
    current = current.parentElement;
  }
  return undefined;
}
