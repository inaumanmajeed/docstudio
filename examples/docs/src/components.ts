import { compile, type Diagnostic } from '../../../src/core/index.js';

export const template = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'title',
      type: 'text',
      content: ['Order ', { path: 'order.number' }],
      style: { fontSize: 18, fontWeight: 'bold' },
    },
    { id: 'rule', type: 'divider', thickness: 0.5, color: '#999999' },
    { id: 'badge', type: 'shape', shape: 'rect', fill: '#eef1ff', stroke: '#3b5bfd', radius: 2 },
    {
      id: 'logo',
      type: 'image',
      src: 'asset:logo',
      alt: 'Company logo',
      fit: 'contain',
      width: 40,
    },
    {
      id: 'verify',
      type: 'qr',
      value: { fn: 'concat', args: ['https://example.com/o/', { path: 'order.number' }] },
      size: 30,
    },
    { id: 'code', type: 'barcode', value: { path: 'order.number' }, format: 'code128', height: 15 },
  ],
};

export function run(): readonly Diagnostic[] {
  return compile({ template, data: { order: { number: 'A-1042' } } }).diagnostics;
}
