import type { ContainerRef, NodeIndex } from './model.js';

const CONTAINERS = new Set(['stack', 'row', 'grid', 'section', 'fixed', 'repeater']);

export interface InsertTarget {
  readonly container: ContainerRef;
  readonly index: number | undefined;
}

export function insertTarget(index: NodeIndex, selectedId: string | undefined): InsertTarget {
  const entry = selectedId === undefined ? undefined : index.entries.get(selectedId);
  if (entry === undefined) return { container: { kind: 'body' }, index: undefined };
  if (CONTAINERS.has(entry.type)) {
    return { container: { kind: 'node', id: entry.id, list: 'children' }, index: undefined };
  }
  return { container: entry.container, index: entry.index + 1 };
}
