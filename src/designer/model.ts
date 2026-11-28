import { appendPointer, type JsonObject, type JsonValue } from '../core/index.js';

export type ContainerRef =
  | { readonly kind: 'body' }
  | { readonly kind: 'header' }
  | { readonly kind: 'footer' }
  | { readonly kind: 'node'; readonly id: string; readonly list: 'children' | 'empty' }
  | { readonly kind: 'slot'; readonly id: string; readonly name: string };

export interface NodeEntry {
  readonly id: string;
  readonly type: string;
  readonly pointer: string;
  readonly listPointer: string;
  readonly index: number;
  readonly container: ContainerRef;
  readonly depth: number;
  readonly node: JsonObject;
}

export interface NodeIndex {
  readonly entries: ReadonlyMap<string, NodeEntry>;
  readonly truncated: boolean;
  readonly duplicates: readonly string[];
}

export const MAX_INDEXED_NODES = 200_000;

export function isJsonObject(value: JsonValue | undefined): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function listAt(node: JsonObject, key: string): JsonValue[] | undefined {
  const value = node[key];
  return Array.isArray(value) ? value : undefined;
}

interface Job {
  readonly list: JsonValue[];
  readonly listPointer: string;
  readonly container: ContainerRef;
  readonly depth: number;
}

export function buildIndex(doc: JsonValue): NodeIndex {
  const entries = new Map<string, NodeEntry>();
  const duplicates: string[] = [];
  let truncated = false;
  if (!isJsonObject(doc)) return { entries, truncated, duplicates };
  const stack: Job[] = [];
  const pushList = (
    list: JsonValue[] | undefined,
    listPointer: string,
    container: ContainerRef,
    depth: number,
  ): void => {
    if (list !== undefined) stack.push({ list, listPointer, container, depth });
  };
  const page = doc['page'];
  if (isJsonObject(page)) {
    const footer = page['footer'];
    const header = page['header'];
    if (isJsonObject(footer)) {
      pushList(listAt(footer, 'children'), '/page/footer/children', { kind: 'footer' }, 0);
    }
    if (isJsonObject(header)) {
      pushList(listAt(header, 'children'), '/page/header/children', { kind: 'header' }, 0);
    }
  }
  pushList(listAt(doc, 'body'), '/body', { kind: 'body' }, 0);
  while (stack.length > 0) {
    const job = stack.pop();
    if (job === undefined) break;
    const found: NodeEntry[] = [];
    for (let index = 0; index < job.list.length; index += 1) {
      const node = job.list[index];
      if (!isJsonObject(node)) continue;
      const id = node['id'];
      const type = node['type'];
      if (typeof id !== 'string' || typeof type !== 'string') continue;
      if (entries.size >= MAX_INDEXED_NODES) {
        truncated = true;
        break;
      }
      const pointer = appendPointer(job.listPointer, index);
      if (entries.has(id)) duplicates.push(id);
      const entry: NodeEntry = {
        id,
        type,
        pointer,
        listPointer: job.listPointer,
        index,
        container: job.container,
        depth: job.depth,
        node,
      };
      entries.set(id, entry);
      found.push(entry);
    }
    for (let i = found.length - 1; i >= 0; i -= 1) {
      const entry = found[i];
      if (entry === undefined) continue;
      const depth = entry.depth + 1;
      pushList(
        listAt(entry.node, 'empty'),
        `${entry.pointer}/empty`,
        { kind: 'node', id: entry.id, list: 'empty' },
        depth,
      );
      const slots = entry.node['slots'];
      if (isJsonObject(slots)) {
        for (const name of Object.keys(slots).reverse()) {
          const list = slots[name];
          if (Array.isArray(list)) {
            pushList(
              list,
              appendPointer(`${entry.pointer}/slots`, name),
              { kind: 'slot', id: entry.id, name },
              depth,
            );
          }
        }
      }
      pushList(
        listAt(entry.node, 'children'),
        `${entry.pointer}/children`,
        { kind: 'node', id: entry.id, list: 'children' },
        depth,
      );
    }
  }
  return { entries, truncated, duplicates };
}

export function containerPointer(index: NodeIndex, container: ContainerRef): string | undefined {
  switch (container.kind) {
    case 'body':
      return '/body';
    case 'header':
      return '/page/header/children';
    case 'footer':
      return '/page/footer/children';
    case 'node': {
      const entry = index.entries.get(container.id);
      return entry === undefined ? undefined : `${entry.pointer}/${container.list}`;
    }
    case 'slot': {
      const entry = index.entries.get(container.id);
      return entry === undefined
        ? undefined
        : appendPointer(`${entry.pointer}/slots`, container.name);
    }
  }
}

export function isDescendantOrSelf(index: NodeIndex, ancestorId: string, id: string): boolean {
  const ancestor = index.entries.get(ancestorId);
  const target = index.entries.get(id);
  if (ancestor === undefined || target === undefined) return false;
  return target.pointer === ancestor.pointer || target.pointer.startsWith(`${ancestor.pointer}/`);
}

export function mapRdtId(rdtId: string, index: NodeIndex, prefix?: string): string | undefined {
  const unprefixed =
    prefix !== undefined && rdtId.startsWith(`${prefix}:`) ? rdtId.slice(prefix.length + 1) : rdtId;
  const hash = unprefixed.indexOf('#');
  const base = hash === -1 ? unprefixed : unprefixed.slice(0, hash);
  if (index.entries.has(base)) return base;
  let cut = base.lastIndexOf(':');
  while (cut > 0) {
    const prefix = base.slice(0, cut);
    if (index.entries.has(prefix)) return prefix;
    cut = base.lastIndexOf(':', cut - 1);
  }
  return undefined;
}

export function entryForPointer(index: NodeIndex, pointer: string): NodeEntry | undefined {
  let best: NodeEntry | undefined;
  for (const entry of index.entries.values()) {
    const hit = pointer === entry.pointer || pointer.startsWith(`${entry.pointer}/`);
    if (hit && (best === undefined || entry.pointer.length > best.pointer.length)) best = entry;
  }
  return best;
}

export function ancestorIds(index: NodeIndex, id: string): string[] {
  const result: string[] = [];
  let current = index.entries.get(id);
  while (
    current !== undefined &&
    (current.container.kind === 'node' || current.container.kind === 'slot')
  ) {
    result.push(current.container.id);
    current = index.entries.get(current.container.id);
  }
  return result;
}

export function parentOf(index: NodeIndex, id: string): NodeEntry | undefined {
  const entry = index.entries.get(id);
  if (entry === undefined) return undefined;
  const container = entry.container;
  return container.kind === 'node' || container.kind === 'slot'
    ? index.entries.get(container.id)
    : undefined;
}
