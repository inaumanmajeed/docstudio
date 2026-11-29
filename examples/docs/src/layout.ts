import { compile, type Rdt } from '../../../src/core/index.js';

export const template = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'page',
      type: 'stack',
      gap: 4,
      children: [
        {
          id: 'parties',
          type: 'row',
          gap: 8,
          justify: 'between',
          children: [
            { id: 'from', type: 'text', content: ['From: ', { path: 'from' }] },
            { id: 'to', type: 'text', content: ['To: ', { path: 'to' }] },
          ],
        },
        {
          id: 'facts',
          type: 'grid',
          columns: [40, 'auto'],
          gap: 2,
          children: [
            { id: 'k1', type: 'text', content: ['Date'] },
            { id: 'v1', type: 'text', content: [{ path: 'date' }] },
          ],
        },
        {
          id: 'stamp',
          type: 'fixed',
          size: { w: 80, h: 30 },
          children: [
            {
              id: 'seal',
              type: 'text',
              content: ['PAID'],
              frame: { x: 10, y: 5, w: 40, h: 12, rotate: -15 },
            },
          ],
        },
        {
          id: 'notes',
          type: 'section',
          config: { direction: 'rtl' },
          children: [{ id: 'arabic', type: 'text', content: ['ملاحظات'] }],
        },
      ],
    },
  ],
};

export function run(): Rdt {
  const result = compile({
    template,
    data: { from: 'Ada', to: 'Grace', date: '2026-03-05' },
  });
  if (result.tree === undefined) throw new Error(JSON.stringify(result.diagnostics));
  return result.tree;
}
