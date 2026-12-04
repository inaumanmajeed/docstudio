import { describe, expect, it } from 'vitest';
import type { ComponentStore } from '../composite/types.js';
import type { RdtNode, RdtTable } from '../rdt/types.js';
import { compile } from './compile.js';

const text = (id: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  id,
  type: 'text',
  content: [id],
  ...extra,
});

function body(
  nodes: unknown[],
  extra: Record<string, unknown> = {},
  components?: ComponentStore,
  config: Record<string, unknown> = {},
): readonly RdtNode[] {
  const result = compile({
    template: { schemaVersion: '1.0.0', body: nodes, ...extra },
    data: { rows: [{ v: 'a' }, { v: 'b' }] },
    config: { missingData: 'blank', ...config },
    ...(components === undefined ? {} : { components }),
  });
  if (result.tree === undefined) throw new Error(JSON.stringify(result.diagnostics));
  return result.tree.body;
}

function find(nodes: readonly RdtNode[], id: string): RdtNode {
  for (const node of nodes) {
    if (node.id === id || node.id.startsWith(`${id}#`)) return node;
    if ('children' in node) {
      try {
        return find(node.children, id);
      } catch {
        continue;
      }
    }
  }
  throw new Error(`node ${id} not found`);
}

function table(nodes: readonly RdtNode[]): RdtTable {
  const node = nodes[0];
  if (node?.kind !== 'table') throw new Error('not a table');
  return node;
}

describe('text style inheritance from containers', () => {
  it('lets text inherit color and font size from a stack', () => {
    const nodes = body([
      {
        id: 's',
        type: 'stack',
        style: { color: '#ff0000', fontSize: 7, fontWeight: 'bold' },
        children: [text('t')],
      },
    ]);
    expect(find(nodes, 't').style).toMatchObject({
      color: '#ff0000',
      fontSize: 7,
      fontWeight: 'bold',
    });
  });

  it('keeps an explicit child style over the inherited value and inherits the rest', () => {
    const nodes = body([
      {
        id: 's',
        type: 'stack',
        style: { color: '#ff0000', fontSize: 7 },
        children: [text('t', { style: { color: '#0000ff' } })],
      },
    ]);
    expect(find(nodes, 't').style).toMatchObject({ color: '#0000ff', fontSize: 7 });
  });

  it('does not inherit box properties', () => {
    const nodes = body([
      {
        id: 's',
        type: 'stack',
        style: {
          color: '#ff0000',
          background: '#eeeeee',
          padding: 4,
          margin: 3,
          border: { width: 1, color: '#000000' },
          opacity: 0.5,
        },
        children: [text('t')],
      },
    ]);
    const style = find(nodes, 't').style;
    expect(style.color).toBe('#ff0000');
    expect(style.background).toBeUndefined();
    expect(style.padding).toBeUndefined();
    expect(style.margin).toBeUndefined();
    expect(style.border).toBeUndefined();
    expect(style.opacity).toBeUndefined();
  });

  it('cascades through nested containers and lets the nearest container win', () => {
    const nodes = body([
      {
        id: 'outer',
        type: 'stack',
        style: { color: '#ff0000', fontSize: 9, fontStyle: 'italic' },
        children: [
          {
            id: 'row',
            type: 'row',
            style: { fontSize: 6 },
            children: [
              {
                id: 'grid',
                type: 'grid',
                columns: ['1fr'],
                children: [
                  {
                    id: 'fixed',
                    type: 'fixed',
                    size: { w: 40, h: 20 },
                    children: [text('deep')],
                  },
                ],
              },
            ],
          },
          text('side'),
        ],
      },
    ]);
    expect(find(nodes, 'deep').style).toMatchObject({
      color: '#ff0000',
      fontSize: 6,
      fontStyle: 'italic',
    });
    expect(find(nodes, 'side').style).toMatchObject({ color: '#ff0000', fontSize: 9 });
  });

  it('leaves content outside the container on the document style', () => {
    const nodes = body(
      [
        { id: 's', type: 'stack', style: { color: '#ff0000' }, children: [text('in')] },
        text('out'),
      ],
      {},
      undefined,
      { style: { color: '#123456' } },
    );
    expect(find(nodes, 'in').style.color).toBe('#ff0000');
    expect(find(nodes, 'out').style.color).toBe('#123456');
  });

  it('inherits from a named style and from an applying conditional style', () => {
    const nodes = body(
      [
        {
          id: 'named',
          type: 'stack',
          styleRef: 'small',
          children: [text('a')],
        },
        {
          id: 'cond',
          type: 'stack',
          styleWhen: [
            { when: true, style: { color: '#00aa00' } },
            { when: false, style: { color: '#aa0000' } },
          ],
          children: [text('b')],
        },
      ],
      { styles: { small: { fontSize: 6 } } },
    );
    expect(find(nodes, 'a').style.fontSize).toBe(6);
    expect(find(nodes, 'b').style.color).toBe('#00aa00');
  });

  it('inherits for every row of a repeater inside a container', () => {
    const nodes = body([
      {
        id: 's',
        type: 'stack',
        style: { color: '#ff0000' },
        children: [
          { id: 'r', type: 'repeater', source: { path: 'rows' }, children: [text('item')] },
        ],
      },
    ]);
    const stack = nodes[0];
    if (stack?.kind !== 'stack') throw new Error('not a stack');
    expect(stack.children).toHaveLength(2);
    for (const child of stack.children) expect(child.style.color).toBe('#ff0000');
  });

  it('lets a section override an outer value and keeps the other outer values', () => {
    const nodes = body([
      {
        id: 'outer',
        type: 'stack',
        style: { color: '#ff0000', fontSize: 7 },
        children: [
          {
            id: 'sec',
            type: 'section',
            config: { style: { color: '#00aa00' } },
            children: [text('t')],
          },
          { id: 'plain', type: 'section', config: { tokens: { a: 1 } }, children: [text('u')] },
        ],
      },
    ]);
    expect(find(nodes, 't').style).toMatchObject({ color: '#00aa00', fontSize: 7 });
    expect(find(nodes, 'u').style).toMatchObject({ color: '#ff0000', fontSize: 7 });
  });

  it('lets a section direction win over the direction of an outer container', () => {
    const nodes = body([
      {
        id: 'outer',
        type: 'stack',
        style: { direction: 'ltr' },
        children: [
          { id: 'sec', type: 'section', config: { direction: 'rtl' }, children: [text('t')] },
        ],
      },
    ]);
    expect(find(nodes, 't').style.direction).toBe('rtl');
  });

  it('inherits through a component body and into slot content from the placement', () => {
    const components: ComponentStore = {
      get: (name, version) =>
        name === 'card' && version === '1.0.0'
          ? {
              template: {
                schemaVersion: '1.0.0',
                body: [
                  {
                    id: 'frame',
                    type: 'stack',
                    style: { fontSize: 6, color: '#336699' },
                    children: [text('own'), { id: 'slot', type: 'slot', slot: 'main' }],
                  },
                ],
              },
            }
          : undefined,
    };
    const nodes = body(
      [
        {
          id: 'use',
          type: 'component',
          ref: 'card@1.0.0',
          style: { color: '#ff0000' },
          slots: { main: [text('given')] },
        },
      ],
      { imports: [{ alias: 'card', ref: 'card@1.0.0' }] },
      components,
    );
    expect(find(nodes, 'use:own').style).toMatchObject({ fontSize: 6, color: '#336699' });
    expect(find(nodes, 'given').style).toMatchObject({ fontSize: 6, color: '#336699' });
  });
});

describe('component call style inheritance', () => {
  it('gives an unstyled component body the style of the call site', () => {
    const components: ComponentStore = {
      get: (name, version) =>
        name === 'plain' && version === '1.0.0'
          ? { template: { schemaVersion: '1.0.0', body: [text('inside')] } }
          : undefined,
    };
    const nodes = body(
      [
        {
          id: 'use',
          type: 'component',
          ref: 'plain@1.0.0',
          style: { color: '#ff0000', fontSize: 8 },
        },
      ],
      { imports: [{ alias: 'plain', ref: 'plain@1.0.0' }] },
      components,
    );
    expect(find(nodes, 'use:inside').style).toMatchObject({ color: '#ff0000', fontSize: 8 });
  });
});

describe('table style inheritance', () => {
  const tableNode = (extra: Record<string, unknown>): unknown[] => [
    {
      id: 'tb',
      type: 'table',
      source: { path: 'rows' },
      columns: [
        { id: 'c1', header: 'One', cell: { path: 'v' } },
        { id: 'c2', header: 'Two', cell: { path: 'v' }, style: { color: '#0000ff' } },
      ],
      footer: [{ cells: [{ text: 'sum' }, { text: 'x', style: { fontWeight: 'bold' } }] }],
      ...extra,
    },
  ];

  it('gives column cells the table font size and color unless the column overrides them', () => {
    const t = table(body(tableNode({ style: { fontSize: 7, color: '#ff0000' } })));
    expect(t.columns[0]?.style).toMatchObject({ fontSize: 7, color: '#ff0000' });
    expect(t.columns[1]?.style).toMatchObject({ fontSize: 7, color: '#0000ff' });
  });

  it('gives header and static cell styles the table text properties', () => {
    const t = table(
      body(
        tableNode({
          style: { fontSize: 7 },
          headerStyle: { fontWeight: 'bold' },
          footer: [{ cells: [{ text: 'x', style: { fontWeight: 'bold' } }] }],
          columns: [
            {
              id: 'c1',
              header: 'One',
              cell: { path: 'v' },
              headerStyle: { color: '#445566' },
            },
          ],
        }),
      ),
    );
    expect(t.headerStyle).toMatchObject({ fontSize: 7, fontWeight: 'bold' });
    expect(t.columns[0]?.headerStyle).toMatchObject({ fontSize: 7, color: '#445566' });
    const cell = t.footer[0]?.cells[0];
    expect(cell?.style).toMatchObject({ fontSize: 7, fontWeight: 'bold' });
  });

  it('does not copy box properties of the table into its cells', () => {
    const t = table(
      body(
        tableNode({
          style: {
            fontSize: 7,
            background: '#eeeeee',
            padding: 5,
            border: { width: 1, color: '#000000' },
          },
        }),
      ),
    );
    const style = t.columns[0]?.style;
    expect(style?.fontSize).toBe(7);
    expect(style?.background).toBeUndefined();
    expect(style?.padding).toBeUndefined();
    expect(style?.border).toBeUndefined();
  });

  it('inherits from a container around the table', () => {
    const nodes = body([
      {
        id: 'wrap',
        type: 'stack',
        style: { fontSize: 6 },
        children: tableNode({}),
      },
    ]);
    const wrap = nodes[0];
    if (wrap?.kind !== 'stack') throw new Error('not a stack');
    const inner = wrap.children[0];
    if (inner?.kind !== 'table') throw new Error('not a table');
    expect(inner.columns[0]?.style.fontSize).toBe(6);
  });
});
