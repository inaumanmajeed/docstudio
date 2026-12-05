import { compile } from '../../../src/core/index.js';
import { render } from '../../../src/render/index.js';

export function run(): string {
  const compiled = compile({
    template: {
      schemaVersion: '1.1.0',
      body: [
        {
          id: 'lines',
          type: 'table',
          source: { path: 'items' },
          columns: [
            { id: 'name', header: 'Item', cell: { path: 'name' } },
            { id: 'qty', header: 'Qty', cell: { path: 'qty' }, align: 'end' },
          ],
          footer: [{ cells: [{ text: 'Total' }, { expr: { path: 'total' }, align: 'end' }] }],
          rules: {
            outer: { width: 0.5, color: '#1f2933' },
            header: { width: 0.4, color: '#1f2933' },
            rows: { width: 0.2, color: '#d9e2ec' },
            columns: { width: 0.2, color: '#d9e2ec', style: 'dotted' },
          },
        },
      ],
    },
    data: {
      items: [
        { name: 'Pen', qty: 2 },
        { name: 'Book', qty: 1 },
      ],
      total: 3,
    },
  });
  if (compiled.tree === undefined) throw new Error('did not compile');
  return render(compiled.tree, { target: 'screen' }).html;
}
