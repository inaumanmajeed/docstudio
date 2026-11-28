import type { JsonObject } from '../core/index.js';
import type { NodeIndex } from './model.js';

export type NodeDefaults = Readonly<Record<string, () => JsonObject>>;

export const DEFAULT_NODE_FACTORIES: NodeDefaults = {
  text: () => ({ type: 'text', content: ['Text'] }),
  image: () => ({ type: 'image', src: 'asset:image', alt: '', width: 40, height: 30 }),
  divider: () => ({ type: 'divider', thickness: 0.3 }),
  shape: () => ({ type: 'shape', shape: 'rect', fill: '#d9d9d9', width: 40, height: 20 }),
  stack: () => ({ type: 'stack', gap: 2, children: [] }),
  row: () => ({ type: 'row', gap: 2, children: [] }),
  grid: () => ({ type: 'grid', columns: ['1fr', '1fr'], gap: 2, children: [] }),
  fixed: () => ({ type: 'fixed', size: { w: 180, h: 80 }, children: [] }),
  section: () => ({ type: 'section', children: [] }),
  table: () => ({
    type: 'table',
    source: { path: 'rows' },
    columns: [{ id: 'column1', header: 'Column 1' }],
  }),
  repeater: () => ({ type: 'repeater', source: { path: 'items' }, children: [] }),
  pageNumber: () => ({ type: 'pageNumber' }),
  qr: () => ({ type: 'qr', value: 'https://example.com', size: 30 }),
  barcode: () => ({ type: 'barcode', value: '123456789012', format: 'code128', height: 15 }),
};

export const COMPONENT_NODE_FACTORIES: NodeDefaults = {
  ...DEFAULT_NODE_FACTORIES,
  slot: () => ({ type: 'slot', slot: 'main' }),
};

export const DEFAULT_FRAME = { x: 10, y: 10, w: 50, h: 12 } as const;

export function uniqueId(index: NodeIndex, base: string, taken: ReadonlySet<string>): string {
  const stem = /^[A-Za-z0-9]/.test(base) ? base : `node-${base}`;
  for (let counter = 1; ; counter += 1) {
    const candidate = `${stem}-${String(counter)}`.slice(0, 128);
    if (!index.entries.has(candidate) && !taken.has(candidate)) return candidate;
  }
}
