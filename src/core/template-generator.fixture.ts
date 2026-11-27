import type { JsonObject, JsonValue } from './json.js';

export interface GeneratedTemplate {
  readonly template: JsonObject;
  readonly nodeCount: number;
}

export function generateTemplate(depth: number, fanout = 6): GeneratedTemplate {
  let counter = 0;

  const leaf = (id: string): JsonObject =>
    counter % 3 === 0
      ? {
          id,
          type: 'text',
          content: ['Hello ', { path: 'customer.name', fallback: '-' }],
          style: { color: '#333333', fontSize: 10 },
        }
      : {
          id,
          type: 'table',
          source: { path: 'items' },
          columns: [
            { id: `${id}-c1`, header: 'Item', width: { mode: 'fixed', value: 20 } },
            { id: `${id}-c2`, header: 'Amount', width: { mode: 'auto' }, align: 'end' },
          ],
        };

  const build = (remaining: number): JsonObject => {
    counter += 1;
    const id = `n${String(counter)}`;
    if (remaining === 0) return leaf(id);
    const children: JsonValue[] = [];
    for (let i = 0; i < fanout; i += 1) children.push(build(remaining - 1));
    return { id, type: remaining % 2 === 0 ? 'stack' : 'row', children };
  };

  const root = build(depth);
  return {
    template: { schemaVersion: '1.0.0', name: 'Generated', body: [root] },
    nodeCount: counter,
  };
}
