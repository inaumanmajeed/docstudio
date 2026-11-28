import type { Expr, JsonObject, JsonValue } from '../core/index.js';

export interface StyleWhenEntry {
  readonly when: Expr;
  readonly style: JsonObject;
}

function clamp(index: number, length: number): number {
  return Math.min(Math.max(index, 0), length);
}

export function insertItem<T>(items: readonly T[], item: T, index?: number): T[] {
  const at = clamp(index ?? items.length, items.length);
  return [...items.slice(0, at), item, ...items.slice(at)];
}

export function removeItem<T>(items: readonly T[], index: number): T[] {
  if (index < 0 || index >= items.length) return [...items];
  return items.filter((_, position) => position !== index);
}

export function replaceItem<T>(items: readonly T[], index: number, item: T): T[] {
  if (index < 0 || index >= items.length) return [...items];
  return items.map((existing, position) => (position === index ? item : existing));
}

export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= items.length) return [...items];
  const target = clamp(to, items.length - 1);
  const moved = items[from];
  if (moved === undefined || target === from) return [...items];
  const rest = items.filter((_, position) => position !== from);
  return [...rest.slice(0, target), moved, ...rest.slice(target)];
}

export function setStyleProperty(
  style: JsonObject,
  key: string,
  value: JsonValue | undefined,
): JsonObject {
  const next: JsonObject = {};
  for (const [name, existing] of Object.entries(style)) {
    if (name !== key) next[name] = existing;
  }
  if (value !== undefined) next[key] = value;
  return next;
}

export function summarizeSegment(
  segment: Expr | undefined,
  describe: (name: string) => string,
): string {
  if (typeof segment === 'string') return segment === '' ? '""' : segment;
  if (segment === null || segment === undefined) return 'empty';
  if (typeof segment === 'number' || typeof segment === 'boolean') return String(segment);
  if ('fn' in segment) return describe(segment.fn);
  return `{${segment.path}}`;
}
