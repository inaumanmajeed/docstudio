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

export type Region = 'header' | 'body' | 'footer';

export function resolveInsertTarget(
  index: NodeIndex,
  selection: readonly string[],
  region: Region | undefined,
): InsertTarget {
  if (region !== undefined && selection.length === 0) {
    return { container: { kind: region }, index: undefined };
  }
  return insertTarget(index, selection[0]);
}
