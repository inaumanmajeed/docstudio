import { compile, type Rdt } from '../../../src/core/index.js';

export const template = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'lines',
      type: 'table',
      source: { path: 'items' },
      repeatHeader: true,
      zebra: true,
      rowBreak: 'avoid',
      columns: [
        {
          id: 'name',
          header: 'Item',
          cell: { path: 'name' },
          width: { mode: 'percent', value: 50 },
        },
        { id: 'qty', header: 'Qty', cell: { path: 'qty' }, align: 'end' },
        {
          id: 'total',
          header: 'Total',
          cell: { fn: 'mul', args: [{ path: 'qty' }, { path: 'price' }] },
          align: 'end',
        },
      ],
      footer: [
        {
          cells: [
            { text: 'Subtotal', span: 2 },
            {
              expr: {
                fn: 'sum',
                args: [{ path: '$rows' }],
                of: { fn: 'mul', args: [{ path: 'qty' }, { path: 'price' }] },
              },
              align: 'end',
            },
          ],
        },
      ],
      emptyState: { mode: 'message', text: 'No lines' },
    },
  ],
};

export function run(items: readonly { name: string; qty: number; price: number }[]): Rdt {
  const result = compile({ template, data: { items } });
  if (result.tree === undefined) throw new Error(JSON.stringify(result.diagnostics));
  return result.tree;
}
