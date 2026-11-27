import type { JsonObject, JsonValue } from '../json.js';
import type { Migration } from './registry.js';

function mapNodes(
  nodes: JsonValue | undefined,
  change: (node: JsonObject) => JsonObject,
): JsonValue[] {
  if (!Array.isArray(nodes)) return [];
  return nodes.map((node) => {
    if (typeof node !== 'object' || node === null || Array.isArray(node)) return node;
    const changed = change(node);
    const children = changed['children'];
    return Array.isArray(children) ? { ...changed, children: mapNodes(children, change) } : changed;
  });
}

export const TEXT_TO_CONTENT: Migration = {
  from: '0.8.0',
  to: '0.9.0',
  apply(template) {
    return {
      ...template,
      body: mapNodes(template['body'], (node) => {
        if (node['type'] !== 'text' || typeof node['text'] !== 'string') return node;
        const { text, ...rest } = node;
        return { ...rest, content: [text] };
      }),
    };
  },
};

export const TITLE_TO_NAME: Migration = {
  from: '0.9.0',
  to: '1.0.0',
  apply(template) {
    const { title, ...rest } = template;
    return typeof title === 'string' ? { ...rest, name: title } : rest;
  },
};

export const TEST_MIGRATIONS: readonly Migration[] = [TEXT_TO_CONTENT, TITLE_TO_NAME];

export function legacyTemplate(): JsonObject {
  return {
    schemaVersion: '0.8.0',
    title: 'Legacy invoice',
    body: [
      { id: 'a', type: 'text', text: 'Hello' },
      {
        id: 'g',
        type: 'stack',
        children: [
          { id: 'b', type: 'text', text: 'Nested' },
          { id: 'c', type: 'divider' },
        ],
      },
    ],
  };
}

export function deepFreeze<T>(value: T): T {
  const pending: unknown[] = [value];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    if (typeof next === 'object' && next !== null && !Object.isFrozen(next)) {
      Object.freeze(next);
      for (const member of Object.values(next)) pending.push(member);
    }
  }
  return value;
}
