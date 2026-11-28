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
  const root = doc.documentElement;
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
    size: { w: root.scrollWidth, h: root.scrollHeight },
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
