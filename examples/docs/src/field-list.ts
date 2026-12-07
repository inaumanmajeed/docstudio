import { compile, type Rdt } from '../../../src/core/index.js';

export const template = {
  schemaVersion: '1.1.0',
  body: [
    {
      id: 'summary',
      type: 'fieldList',
      columns: 2,
      gap: 4,
      layout: 'stacked',
      labelStyle: { fontWeight: 600, color: '#6b7280' },
      items: [
        { id: 'number', label: ['Order number'], value: { path: 'order.number' } },
        { id: 'date', label: ['Order date'], value: { path: 'order.date' } },
        { id: 'customer', label: ['Customer'], value: { path: 'order.customer' } },
        {
          id: 'total',
          label: ['Total'],
          value: { fn: 'format', args: ['currency', { path: 'order.total' }, 'USD'] },
          span: 2,
        },
      ],
    },
  ],
};

export function run(order: {
  readonly number: string;
  readonly date: string;
  readonly customer: string;
  readonly total: number;
}): Rdt {
  const result = compile({ template, data: { order } });
  if (result.tree === undefined) throw new Error(JSON.stringify(result.diagnostics));
  return result.tree;
}
